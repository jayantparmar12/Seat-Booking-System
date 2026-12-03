package com.jayant.backend.controller;

import com.jayant.backend.dto.MockChargeRequest;
import com.jayant.backend.dto.MockChargeResponse;
import com.jayant.backend.service.MockGatewayService;
import com.jayant.backend.service.MockGatewayService.GatewayPayment;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/mock-gateway")
@RequiredArgsConstructor
public class MockGatewayController {

    private final MockGatewayService gateway;

    @PostMapping("/charge")
    public MockChargeResponse charge(@Valid @RequestBody MockChargeRequest req) {
        GatewayPayment payment = gateway.charge(req.orderId(), req.amount(), req.cardNumber());
        String signature = "CAPTURED".equals(payment.status())
                ? gateway.sign(payment.orderId(), payment.paymentId())
                : null;
        return new MockChargeResponse(payment.paymentId(), payment.orderId(), payment.status(), signature);
    }
}