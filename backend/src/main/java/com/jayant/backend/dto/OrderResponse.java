package com.jayant.backend.dto;

import java.math.BigDecimal;

public record OrderResponse(String orderId, Long bookingId, BigDecimal amount, String currency) {
}