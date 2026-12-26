package com.clouddb.backend.service;

import java.util.List;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import com.clouddb.backend.dto.CreateDatabaseRequest;
import com.clouddb.backend.dto.DatabaseResponse;
import com.clouddb.backend.dto.ProvisionedDatabaseResponse;
import com.clouddb.backend.entity.DatabaseMetadata;
import com.clouddb.backend.entity.User;
import com.clouddb.backend.repository.DatabaseRepository;
import com.clouddb.backend.repository.UserRepository;

@Service
public class DatabaseService {
    @org.springframework.beans.factory.annotation.Value("${app.database.max-per-user:3}")
    private int maxPerUser = 3;
    private final DatabaseRepository databaseRepository;
    private final UserRepository userRepository;
    private final ProvisionService provisionService;
    private final TransactionTemplate metadataTx;

    public DatabaseService(DatabaseRepository databaseRepository, UserRepository userRepository,
            ProvisionService provisionService, PlatformTransactionManager transactionManager) {
        this.databaseRepository = databaseRepository;
        this.userRepository = userRepository;
        this.provisionService = provisionService;
        this.metadataTx = new TransactionTemplate(transactionManager);
        this.metadataTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional(readOnly = true)
    public List<DatabaseResponse> getUserDatabases(Long userId) {
        return databaseRepository.findByOwner_Id(userId).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public DatabaseResponse getUserDatabase(Long userId, Long databaseId) {
        return toResponse(databaseRepository.findByIdAndOwner_Id(databaseId, userId)
                .orElseThrow(() -> notFound()));
    }

    // Metadata transactions commit before DDL; PostgreSQL CREATE DATABASE cannot run in a transaction.
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    public ProvisionedDatabaseResponse createDatabase(Long userId, CreateDatabaseRequest request) {
        String name = request.databaseName();
        try {
            ProvisionService.validateCustomerName(name);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên database không hợp lệ hoặc dành riêng.");
        }
        if (databaseRepository.existsByDatabaseName(name)) throw conflict();
        try {
            provisionService.checkReady();
            if (provisionService.databaseExists(name)) throw conflict();
        } catch (DataAccessException | IllegalStateException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Hệ thống cấp phát chưa sẵn sàng.");
        }

        Long id = metadataTx.execute(tx -> {
            User owner = userRepository.lockAccount(userId)
                    .filter(u -> "ACTIVE".equals(u.getStatus())).orElseThrow(() ->
                    new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Người dùng không tồn tại."));
            if (databaseRepository.existsByDatabaseName(name)) throw conflict();
            if (databaseRepository.countByOwner_IdAndStatusNot(userId, "FAILED") >= maxPerUser) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Đã đạt giới hạn database của tài khoản.");
            }
            DatabaseMetadata db = new DatabaseMetadata();
            db.setOwner(owner);
            db.setDatabaseName(name);
            db.setDisplayName(request.displayName());
            db.setStatus("CREATING");
            return databaseRepository.saveAndFlush(db).getId();
        });

        String password;
        try {
            password = provisionService.createDatabase(name, id);
        } catch (RuntimeException ex) {
            updateStatus(id, "FAILED");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Cấp phát thất bại. Kiểm tra database ID " + id + " với quản trị viên.");
        }

        DatabaseResponse db = updateStatus(id, "ACTIVE");
        return new ProvisionedDatabaseResponse(db.id(), db.databaseName(), db.displayName(),
                db.status(), db.createdAt(), db.updatedAt(), provisionService.roleName(id), password);
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    public void deleteDatabase(Long userId, Long id) {
        String name = metadataTx.execute(tx -> {
            DatabaseMetadata db = databaseRepository.lockOwned(id, userId).orElseThrow(() -> notFound());
            if (!List.of("ACTIVE", "DELETE_FAILED").contains(db.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Database chưa thể xóa tự động.");
            }
            db.setStatus("DELETING");
            databaseRepository.saveAndFlush(db);
            return db.getDatabaseName();
        });
        try {
            provisionService.deleteDatabase(name, id);
        } catch (RuntimeException ex) {
            updateStatus(id, "DELETE_FAILED");
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Chưa thể xóa database. Ngắt kết nối khách hàng hoặc liên hệ quản trị viên rồi thử lại.");
        }
        metadataTx.executeWithoutResult(tx -> databaseRepository.deleteById(id));
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    public ProvisionedDatabaseResponse resetCredentials(Long userId, Long id) {
        String name = metadataTx.execute(tx -> {
            DatabaseMetadata db = databaseRepository.lockOwned(id, userId).orElseThrow(() -> notFound());
            if (!"ACTIVE".equals(db.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Database chưa sẵn sàng.");
            }
            db.setStatus("ROTATING");
            databaseRepository.saveAndFlush(db);
            return db.getDatabaseName();
        });
        String password;
        try {
            password = provisionService.resetPassword(name, id);
        } catch (RuntimeException ex) {
            updateStatus(id, "ACTIVE");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Chưa thể đổi mật khẩu. Có thể thử lại.");
        }
        DatabaseResponse db = updateStatus(id, "ACTIVE");
        return new ProvisionedDatabaseResponse(db.id(), db.databaseName(), db.displayName(),
                db.status(), db.createdAt(), db.updatedAt(), provisionService.roleName(id), password);
    }

    private DatabaseResponse updateStatus(Long id, String status) {
        return metadataTx.execute(tx -> {
            DatabaseMetadata db = databaseRepository.findById(id).orElseThrow();
            db.setStatus(status);
            return toResponse(databaseRepository.saveAndFlush(db));
        });
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy database.");
    }

    private ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Tên database đã tồn tại.");
    }

    private DatabaseResponse toResponse(DatabaseMetadata db) {
        return new DatabaseResponse(db.getId(), db.getDatabaseName(), db.getDisplayName(),
                db.getStatus(), db.getCreatedAt(), db.getUpdatedAt(),
                List.of("ACTIVE", "ROTATING", "DELETING", "DELETE_FAILED").contains(db.getStatus())
                        ? provisionService.roleName(db.getId()) : null);
    }
}

