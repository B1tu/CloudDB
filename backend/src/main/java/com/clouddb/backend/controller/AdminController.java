package com.clouddb.backend.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.clouddb.backend.service.AdminService;
import com.clouddb.backend.service.AdminService.*;

@RestController
public class AdminController {
    private final AdminService service;

    public AdminController(AdminService service) { this.service = service; }

    @GetMapping("/api/admin/users")
    public Results<Account> users(@RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="") String status, @RequestParam(defaultValue="") String role,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return service.accounts(q, status, role, page, size);
    }

    @GetMapping("/api/admin/users/{id}")
    public Account user(@PathVariable Long id) { return service.account(id); }

    public record StatusRequest(String status) {}

    @PatchMapping("/api/admin/users/{id}/status")
    public Account change(@PathVariable Long id, @RequestBody StatusRequest body, Authentication auth) {
        return service.changeStatus((Long) auth.getPrincipal(), id, body.status());
    }

    @GetMapping("/api/admin/databases")
    public Results<Database> databases(@RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="") String status, @RequestParam(required=false) Long ownerId,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return service.databases(q, status, ownerId, page, size);
    }

    @GetMapping("/api/admin/databases/{id}")
    public Database database(@PathVariable Long id) { return service.database(id); }

    @GetMapping("/api/admin/statistics")
    public Statistics statistics() { return service.statistics(); }

    @GetMapping("/api/databases/{id}/size")
    public Size size(@PathVariable Long id, Authentication auth) {
        boolean admin = auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return service.size(id, (Long) auth.getPrincipal(), admin);
    }
}
