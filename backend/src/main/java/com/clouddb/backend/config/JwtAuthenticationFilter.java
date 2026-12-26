package com.clouddb.backend.config;

import java.io.IOException;
import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.clouddb.backend.entity.User;
import com.clouddb.backend.repository.UserRepository;
import com.clouddb.backend.service.JwtService;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;


public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository) {

        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

            String authHeader = request.getHeader("Authorization");

            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                filterChain.doFilter(request, response);
                return;
            }

            String token = authHeader.substring(7);
            Long userId;

            try {
                userId = jwtService.getUserIdFromToken(token);
            } catch (JwtException | IllegalArgumentException ex) {
                filterChain.doFilter(request, response);
                return;
            }

            User user = userRepository.findById(userId)
                    .filter(u -> "ACTIVE".equals(u.getStatus()))
                    .orElse(null);

            if (user == null) {
                filterChain.doFilter(request, response);
                return;
            }      
                             
            var authentication = new UsernamePasswordAuthenticationToken(
                    user.getId(),
                    null,
                    List.of(new SimpleGrantedAuthority(
                            "ROLE_" + user.getRole()
                    ))
            );

            SecurityContextHolder.getContext()
                    .setAuthentication(authentication);             

            filterChain.doFilter(request, response);
    }
}