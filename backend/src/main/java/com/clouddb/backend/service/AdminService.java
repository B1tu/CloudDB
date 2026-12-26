package com.clouddb.backend.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.clouddb.backend.entity.DatabaseMetadata;
import com.clouddb.backend.entity.User;
import com.clouddb.backend.repository.DatabaseRepository;
import com.clouddb.backend.repository.UserRepository;

@Service
@Transactional(readOnly = true)
public class AdminService {
    private final UserRepository users;
    private final DatabaseRepository databases;
    private final ProvisionService provision;
    private final int limit;
    private static final Set<String> DB_STATES = Set.of("ACTIVE","PENDING","FAILED","CREATING",
            "ROTATING","DELETING","DELETE_FAILED");

    public AdminService(UserRepository users, DatabaseRepository databases, ProvisionService provision,
                        @Value("${app.database.max-per-user:3}") int limit) {
        if (limit < 1) throw new IllegalArgumentException("Database limit must be positive");
        this.users = users;
        this.databases = databases;
        this.provision = provision;
        this.limit = limit;
    }

    public record Results<T>(List<T> items, int page, int size, long totalElements, int totalPages) {
        static <T> Results<T> of(Page<T> data) {
            return new Results<>(data.getContent(), data.getNumber(), data.getSize(),
                    data.getTotalElements(), data.getTotalPages());
        }
    }
    public record Account(Long id, String fullName, String email, String role, String status,
                          LocalDateTime createdAt, LocalDateTime updatedAt) {
        static Account from(User u) {
            return new Account(u.getId(), u.getFullName(), u.getEmail(), u.getRole(),
                    u.getStatus(), u.getCreatedAt(), u.getUpdatedAt());
        }
    }
    public record Database(Long id, Long ownerId, String databaseName, String displayName,
                           String status, LocalDateTime createdAt, LocalDateTime updatedAt) {
        static Database from(DatabaseMetadata d) {
            return new Database(d.getId(), d.getOwner().getId(), d.getDatabaseName(),
                    d.getDisplayName(), d.getStatus(), d.getCreatedAt(), d.getUpdatedAt());
        }
    }
    public record Statistics(long totalUsers, long activeUsers, long disabledUsers, long admins,
                             long totalDatabases, long activeDatabases, long failedDatabases,
                             long deleteFailedDatabases, int maxDatabasesPerUser) {}
    public record Size(Long id, long sizeBytes) {}

    private static PageRequest page(int page, int size, String q) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE || q.length() > 255)
            throw badRequest();
        return PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id"));
    }
    private static String filter(String value, Set<String> choices) {
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        if (!normalized.isEmpty() && !choices.contains(normalized)) throw badRequest();
        return normalized;
    }
    private static ResponseStatusException badRequest() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tham số không hợp lệ.");
    }
    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài nguyên.");
    }

    public Results<Account> accounts(String q, String status, String role, int page, int size) {
        return Results.of(users.search(q.trim(), filter(status, Set.of("ACTIVE","DISABLED")),
                filter(role, Set.of("ADMIN","USER")), page(page,size,q)).map(Account::from));
    }
    public Account account(Long id) {
        return Account.from(users.findById(id).orElseThrow(AdminService::missing));
    }

    @Transactional
    public Account changeStatus(Long actor, Long id, String status) {
        if (!"ACTIVE".equals(status) && !"DISABLED".equals(status)) throw badRequest();
        User target = users.lockAccount(id).orElseThrow(AdminService::missing);
        if (id.equals(actor) || !"USER".equals(target.getRole()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ được cập nhật tài khoản USER khác.");
        if (!Set.of("ACTIVE","DISABLED").contains(target.getStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Trạng thái hiện tại không hỗ trợ thay đổi.");
        target.setStatus(status);
        target.setUpdatedAt(LocalDateTime.now());
        return Account.from(users.saveAndFlush(target));
    }

    public Results<Database> databases(String q, String status, Long ownerId, int page, int size) {
        if (ownerId != null && ownerId <= 0) throw badRequest();
        return Results.of(databases.search(q.trim(), filter(status, DB_STATES), ownerId,
                page(page,size,q)).map(Database::from));
    }
    public Database database(Long id) {
        return Database.from(databases.findById(id).orElseThrow(AdminService::missing));
    }
    public Statistics statistics() {
        return new Statistics(users.count(), users.countByStatus("ACTIVE"), users.countByStatus("DISABLED"),
                users.countByRole("ADMIN"), databases.count(), databases.countByStatus("ACTIVE"),
                databases.countByStatus("FAILED"), databases.countByStatus("DELETE_FAILED"), limit);
    }

    public Size size(Long id, Long caller, boolean admin) {
        DatabaseMetadata db = (admin ? databases.findById(id) : databases.findByIdAndOwner_Id(id, caller))
                .orElseThrow(AdminService::missing);
        if (!"ACTIVE".equals(db.getStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Database chưa hoạt động.");
        try {
            Long bytes = provision.sizeBytes(db.getDatabaseName(), id);
            if (bytes != null) return new Size(id, bytes);
        } catch (DataAccessException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Không đọc được dung lượng.");
        }
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Không khớp database và chủ sở hữu.");
    }
}
