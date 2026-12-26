package com.clouddb.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import com.clouddb.backend.entity.DatabaseMetadata;

public interface DatabaseRepository
        extends JpaRepository<DatabaseMetadata, Long> {

    // Lấy danh sách database thuộc một người dùng
    List<DatabaseMetadata> findByOwner_Id(Long ownerId);

    // Tìm database theo ID và chủ sở hữu
    Optional<DatabaseMetadata> findByIdAndOwner_Id(
            Long id,
            Long ownerId
    );

    // Kiểm tra tên database đã tồn tại hay chưa
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from DatabaseMetadata d where d.id = :id and d.owner.id = :ownerId")
    Optional<DatabaseMetadata> lockOwned(@Param("id") Long id, @Param("ownerId") Long ownerId);

    boolean existsByDatabaseName(String databaseName);

    long countByOwner_IdAndStatusNot(Long ownerId, String excluded);
    long countByStatus(String status);

    @Query("""
        select d from DatabaseMetadata d where (?1 = '' or locate(lower(?1), lower(d.databaseName)) > 0
        or locate(lower(?1), lower(d.displayName)) > 0)
        and (?2 = '' or d.status = ?2) and (?3 is null or d.owner.id = ?3)
        """)
    Page<DatabaseMetadata> search(String keyword, String status, Long ownerId, Pageable page);
}
