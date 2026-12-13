package com.example;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import jakarta.transaction.Transactional;

@Service
public class AuthService {
	
	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	
	public AuthService(
			UserRepository userRepository,
			PasswordEncoder passwordEncoder) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
	}
	
	@Transactional
	public User register(String name, String email, String rawPassword) {
		
		String normalizedEmail = email.trim().toLowerCase();
		
		if(userRepository.existsByEmail(normalizedEmail)) {
			throw new IllegalArgumentException("An account with this email already exists");
			
		}
		
		User user = new User();
		user.setName(name.trim());
		user.setEmail(normalizedEmail);
		
		// Never store the raw password.
        user.setPassword(passwordEncoder.encode(rawPassword));

        // Public registration cannot assign an administrator role.
        user.setRole("ROLE_USER");

        return userRepository.save(user);
		
		
	}
}
