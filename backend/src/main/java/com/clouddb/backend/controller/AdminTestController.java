package com.clouddb.backend.controller;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AdminTestController {

    @GetMapping("/api/admin/test")
    public Map<String, String> testAdmin() {

        return Map.of("message", "ADMIN access granted");
    }
}