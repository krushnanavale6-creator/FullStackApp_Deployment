package com.example;



import java.util.Map;

import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
	
	private final UserRepository userRepository;
	
	private final AuthService authService;
	private final AuthenticationManager authenticationManager;
	
	private final SecurityContextRepository securityContextRepository =
	        new HttpSessionSecurityContextRepository();
	
	public AuthController(AuthService authService, AuthenticationManager authenticationManager, UserRepository userRepository) {
		this.authService = authService;
		this.authenticationManager = authenticationManager;
		this.userRepository = userRepository;
	}
	

@PostMapping("/register")
public ResponseEntity<?> register(
        @RequestBody RegisterRequest request,
        HttpServletRequest httpRequest,
        HttpServletResponse httpResponse) {

    if (request.getName() == null
            || request.getName().isBlank()
            || request.getEmail() == null
            || request.getEmail().isBlank()
            || request.getPassword() == null
            || request.getPassword().length() < 8) {

        return ResponseEntity.badRequest().body(
                Map.of("error",
                "Name and email are required; password must contain at least 8 characters."));
    }

    try {
        User user = authService.register(
                request.getName(),
                request.getEmail(),
                request.getPassword()
        );

        // Authenticate the newly registered user
        Authentication authentication =
                authenticationManager.authenticate(
                        new UsernamePasswordAuthenticationToken(
                                user.getEmail(),
                                request.getPassword()
                        )
                );

        // Create and save the authenticated session
        SecurityContext context =
                SecurityContextHolder.createEmptyContext();

        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);

        securityContextRepository.saveContext(
                context, httpRequest, httpResponse
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Registration successful",
                        "id", user.getId(),
                        "name", user.getName(),
                        "email", user.getEmail(),
                        "role", user.getRole()
                )
        );

    } catch (IllegalArgumentException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(
                Map.of("error", ex.getMessage())
        );
    }
}

	
	public static class RegisterRequest {
        private String name;
        private String email;
        private String password;

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }

        public String getEmail() {
            return email;
        }

        public void setEmail(String email) {
            this.email = email;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }
    }
	
	@PostMapping("/login")
	public ResponseEntity<?> login(
	        @RequestBody LoginRequest request,
	        HttpServletRequest httpRequest,
	        HttpServletResponse httpResponse) {

	    try {
	        Authentication authentication =
	                authenticationManager.authenticate(
	                    new UsernamePasswordAuthenticationToken(
	                        request.getEmail(),
	                        request.getPassword()
	                    )
	                );

	        SecurityContext context =
	                SecurityContextHolder.createEmptyContext();

	        context.setAuthentication(authentication);
	        SecurityContextHolder.setContext(context);

	        securityContextRepository.saveContext(
	                context, httpRequest, httpResponse);

	        return ResponseEntity.ok(Map.of(
	                "message", "Login successful",
	                "email", authentication.getName(),
	                "role", authentication.getAuthorities()
	                        .iterator().next().getAuthority()
	        ));

	    } catch (AuthenticationException ex) {
	        SecurityContextHolder.clearContext();

	        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
	                .body(Map.of(
	                    "error", "Invalid email or password"
	                ));
	    }
	}
	@GetMapping("/me")
	public ResponseEntity<?> getCurrentUser(Authentication authentication) {

	    if (authentication == null || !authentication.isAuthenticated()) {
	        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
	                .body(Map.of("error", "Please log in first"));
	    }

	    return userRepository.findByEmail(authentication.getName())
	            .map(user -> ResponseEntity.ok(
	                    Map.of(
	                            "id", user.getId(),
	                            "name", user.getName(),
	                            "email", user.getEmail(),
	                            "role", user.getRole()
	                    )
	            ))
	            .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
	                    .body(Map.of("error", "User not found")));
	}
	
	@GetMapping("/csrf")
	public CsrfToken getCsrfToken(CsrfToken csrfToken) {
	    return csrfToken;
	}
	
}
