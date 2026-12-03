package com.jayant.backend.service;

import com.jayant.backend.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class MockGatewayService {

    public record GatewayOrder(String orderId, BigDecimal amount, String currency) {
    }

    public record GatewayPayment(String paymentId, String orderId, BigDecimal amount, String currency, String status) {
    }

    private static final String DECLINED_CARD = "4000000000000002";

    private final Map<String, GatewayOrder> orders = new ConcurrentHashMap<>();
    private final Map<String, GatewayPayment> payments = new ConcurrentHashMap<>();

    @Value("${payment.gateway.secret}")
    private String secret;

    public GatewayOrder createOrder(BigDecimal amount, String currency) {
        GatewayOrder order = new GatewayOrder(
                "order_" + UUID.randomUUID().toString().replace("-", ""), amount, currency);
        orders.put(order.orderId(), order);
        return order;
    }

    public synchronized GatewayPayment charge(String orderId, BigDecimal amount, String cardNumber) {
        GatewayOrder order = orders.get(orderId);
        if (order == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Order not found at gateway");
        }
        boolean alreadyCaptured = payments.values().stream()
                .anyMatch(p -> p.orderId().equals(orderId) && p.status().equals("CAPTURED"));
        if (alreadyCaptured) {
            throw new ApiException(HttpStatus.CONFLICT, "Order is already paid");
        }
        String card = cardNumber.replaceAll("\\s", "");
        String status = DECLINED_CARD.equals(card) ? "FAILED" : "CAPTURED";
        GatewayPayment payment = new GatewayPayment(
                "pay_" + UUID.randomUUID().toString().replace("-", ""),
                orderId, amount, order.currency(), status);
        payments.put(payment.paymentId(), payment);
        return payment;
    }

    public Optional<GatewayPayment> fetchPayment(String paymentId) {
        return Optional.ofNullable(payments.get(paymentId));
    }

    public String sign(String orderId, String paymentId) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] hash = mac.doFinal((orderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new IllegalStateException("Could not sign payment", e);
        }
    }

    public boolean verifySignature(String orderId, String paymentId, String signature) {
        byte[] expected = sign(orderId, paymentId).getBytes(StandardCharsets.UTF_8);
        byte[] actual = signature.getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(expected, actual);
    }
}