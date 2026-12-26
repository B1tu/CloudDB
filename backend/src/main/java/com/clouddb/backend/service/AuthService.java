package com.clouddb.backend.service;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.clouddb.backend.dto.LoginRequest;
import com.clouddb.backend.dto.LoginResponse;
import com.clouddb.backend.dto.RegisterRequest;
import com.clouddb.backend.dto.RegisterResponse;
import com.clouddb.backend.entity.User;
import com.clouddb.backend.exception.DuplicateEmailException;
import com.clouddb.backend.exception.InvalidPasswordException;
import com.clouddb.backend.repository.UserRepository;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {

        // 1. Chuẩn hóa email
        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        // 2. Kiểm tra email đã tồn tại
        if (userRepository.existsByEmail(email)) {
            throw new DuplicateEmailException(
                    "Email đã được sử dụng."
            );
        }

        // 3. Kiểm tra giới hạn 72 byte của BCrypt
        int passwordBytes = request.password()
                .getBytes(StandardCharsets.UTF_8)
                .length;

        if (passwordBytes > 72) {
            throw new InvalidPasswordException(
                    "Mật khẩu không được vượt quá 72 byte UTF-8."
            );
        }

        // 4. Mã hóa mật khẩu
        String passwordHash = passwordEncoder.encode(
                request.password()
        );

        // 5. Tạo đối tượng User
        User user = new User();

        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordHash);

        // 6. Lưu User vào PostgreSQL
        User savedUser = userRepository.save(user);

        // 7. Trả về thông tin đăng ký
        return new RegisterResponse(
                savedUser.getId(),
                savedUser.getFullName(),
                savedUser.getEmail(),
                savedUser.getRole(),
                savedUser.getStatus(),
                "Đăng ký tài khoản thành công."
        );
    }
        @Transactional(readOnly = true)
        public LoginResponse login(LoginRequest request) {

                // 1. Chuẩn hóa email
                String email = request.email()
                        .trim()
                        .toLowerCase(Locale.ROOT);

                // 2. Tìm tài khoản theo email
                User user = userRepository.findByEmail(email)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Email hoặc mật khẩu không chính xác."
                        ));

                // 3. Kiểm tra giới hạn 72 byte của BCrypt
                int passwordBytes = request.password()
                        .getBytes(StandardCharsets.UTF_8)
                        .length;

                if (passwordBytes > 72) {
                        throw new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Email hoặc mật khẩu không chính xác."
                        );
                }

                // 4. Kiểm tra mật khẩu bằng BCrypt
                boolean passwordMatches = passwordEncoder.matches(
                        request.password(),
                        user.getPasswordHash()
                );

                if (!passwordMatches) {
                        throw new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Email hoặc mật khẩu không chính xác."
                        );
                }

                // 5. Kiểm tra trạng thái tài khoản
                if (!"ACTIVE".equals(user.getStatus())) {
                        throw new ResponseStatusException(
                                HttpStatus.FORBIDDEN,
                                "Tài khoản không còn hoạt động."
                        );
                }
                // 6. Trả về thông tin đăng nhập
                String accessToken = jwtService.generateToken(user.getId());

                return new LoginResponse(
                        user.getId(),
                        user.getFullName(),
                        user.getEmail(),
                        user.getRole(),
                        user.getStatus(),
                        "Đăng nhập thành công.",
                        accessToken
                );
        }
}