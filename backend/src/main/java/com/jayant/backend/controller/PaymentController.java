package com.jayant.backend.controller;

import com.jayant.backend.dto.BookingResponse;
import com.jayant.backend.dto.CreateOrderRequest;
import com.jayant.backend.dto.OrderResponse;
import com.jayant.backend.dto.VerifyPaymentRequest;
import com.jayant.backend.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse createOrder(Authentication auth, @Valid @RequestBody CreateOrderRequest req) {
        return paymentService.createOrder(auth.getName(), req.bookingId());
    }

    @PostMapping("/verify")
    public BookingResponse verify(Authentication auth, @Valid @RequestBody VerifyPaymentRequest req) {
        return paymentService.verify(auth.getName(), req);
    }
}