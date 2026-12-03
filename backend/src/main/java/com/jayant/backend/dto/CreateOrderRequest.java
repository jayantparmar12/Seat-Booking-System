package com.jayant.backend.dto;

import jakarta.validation.constraints.NotNull;

public record CreateOrderRequest(@NotNull Long bookingId) {
}