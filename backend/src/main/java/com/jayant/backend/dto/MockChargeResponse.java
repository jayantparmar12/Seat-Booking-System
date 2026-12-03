package com.jayant.backend.dto;

public record MockChargeResponse(String paymentId, String orderId, String status, String signature) {
}