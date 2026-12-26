
package com.clouddb.backend.repository;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;

import com.clouddb.backend.entity.User;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = ?1")
    Optional<User> lockAccount(Long id);

    @Query("""
        select u from User u where (?1 = '' or locate(lower(?1), lower(u.email)) > 0
        or locate(lower(?1), lower(u.fullName)) > 0)
        and (?2 = '' or u.status = ?2) and (?3 = '' or u.role = ?3)
        """)
    Page<User> search(String keyword, String status, String role, Pageable page);
    long countByStatus(String status);
    long countByRole(String role);
}
