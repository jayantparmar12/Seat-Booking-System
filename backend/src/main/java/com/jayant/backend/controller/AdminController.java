package com.jayant.backend.controller;

import com.jayant.backend.dto.ShowRequest;
import com.jayant.backend.dto.ShowResponse;
import com.jayant.backend.dto.SignupRequest;
import com.jayant.backend.dto.UserResponse;
import com.jayant.backend.service.AuthService;
import com.jayant.backend.service.ShowService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final ShowService showService;
    private final AuthService authService;

    @PostMapping("/shows")
    @ResponseStatus(HttpStatus.CREATED)
    public ShowResponse createShow(@Valid @RequestBody ShowRequest req) {
        return showService.create(req);
    }

    @DeleteMapping("/shows/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteShow(@PathVariable Long id) {
        showService.delete(id);
    }

    @PostMapping("/admins")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createAdmin(@Valid @RequestBody SignupRequest req) {
        return authService.createAdmin(req);
    }
}