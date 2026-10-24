package com.example;


import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class WebController {

    @GetMapping("/")
    public String showHomePage() {
        // This tells Spring Boot to look for Gym.html in the templates folder
        return "Gym"; 
    }
}