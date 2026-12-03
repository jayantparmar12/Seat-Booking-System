package com.jayant.backend.service;

import com.jayant.backend.dto.BookingResponse;
import com.jayant.backend.dto.OrderResponse;
import com.jayant.backend.dto.VerifyPaymentRequest;
import com.jayant.backend.entity.*;
import com.jayant.backend.exception.ApiException;
import com.jayant.backend.repository.BookingRepository;
import com.jayant.backend.repository.PaymentRepository;
import com.jayant.backend.repository.SeatRepository;
import com.jayant.backend.service.MockGatewayService.GatewayOrder;
import com.jayant.backend.service.MockGatewayService.GatewayPayment;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final String CURRENCY = "INR";

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final SeatRepository seatRepository;
    private final MockGatewayService gateway;
    private final BookingService bookingService;

    @Transactional
    public OrderResponse createOrder(String email, Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!booking.getUser().getEmail().equals(email)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not your booking");
        }
        if (booking.getStatus() != BookingStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "Booking is " + booking.getStatus());
        }
        if (booking.getHoldExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ApiException(HttpStatus.GONE, "Hold expired, please select seats again");
        }

        GatewayOrder order = gateway.createOrder(booking.getTotalAmount(), CURRENCY);
        paymentRepository.save(Payment.builder()
                .booking(booking)
                .gatewayOrderId(order.orderId())
                .amount(order.amount())
                .currency(order.currency())
                .status(PaymentStatus.CREATED)
                .createdAt(LocalDateTime.now())
                .build());
        return new OrderResponse(order.orderId(), booking.getId(), order.amount(), order.currency());
    }

    @Transactional(noRollbackFor = ApiException.class)
    public BookingResponse verify(String email, VerifyPaymentRequest req) {
        Payment payment = paymentRepository.lockByGatewayOrderId(req.orderId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found"));
        Booking booking = payment.getBooking();

        if (!booking.getUser().getEmail().equals(email)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not your order");
        }
        if (payment.getStatus() != PaymentStatus.CREATED) {
            throw new ApiException(HttpStatus.CONFLICT, "Order is already " + payment.getStatus());
        }

        if (!gateway.verifySignature(req.orderId(), req.paymentId(), req.signature())) {
            throw reject(payment, PaymentStatus.FAILED, "Invalid signature",
                    HttpStatus.BAD_REQUEST, "Payment signature is invalid");
        }

        GatewayPayment gp = gateway.fetchPayment(req.paymentId()).orElse(null);
        if (gp == null) {
            throw reject(payment, PaymentStatus.FAILED, "Payment not found at gateway",
                    HttpStatus.BAD_REQUEST, "Payment not found at the gateway");
        }
        if (!gp.orderId().equals(payment.getGatewayOrderId())) {
            throw reject(payment, PaymentStatus.FAILED, "Payment belongs to a different order",
                    HttpStatus.BAD_REQUEST, "Payment does not belong to this order");
        }
        if (paymentRepository.existsByGatewayPaymentId(gp.paymentId())) {
            throw reject(payment, PaymentStatus.FAILED, "Payment id already used",
                    HttpStatus.CONFLICT, "This payment was already used");
        }

        payment.setGatewayPaymentId(gp.paymentId());

        if (!"CAPTURED".equals(gp.status())) {
            throw reject(payment, PaymentStatus.FAILED, "Payment was not captured",
                    HttpStatus.PAYMENT_REQUIRED, "Payment was not completed");
        }
        if (!gp.currency().equals(payment.getCurrency())) {
            throw reject(payment, PaymentStatus.REFUND_PENDING, "Currency mismatch",
                    HttpStatus.BAD_REQUEST, "Currency mismatch, your payment will be refunded");
        }
        if (gp.amount().compareTo(payment.getAmount()) != 0
                || payment.getAmount().compareTo(booking.getTotalAmount()) != 0) {
            throw reject(payment, PaymentStatus.REFUND_PENDING,
                    "Amount mismatch: paid " + gp.amount() + ", expected " + booking.getTotalAmount(),
                    HttpStatus.BAD_REQUEST, "Paid amount does not match the booking amount, your payment will be refunded");
        }

        if (booking.getStatus() != BookingStatus.PENDING) {
            throw reject(payment, PaymentStatus.REFUND_PENDING, "Booking is " + booking.getStatus(),
                    HttpStatus.CONFLICT, "Booking is no longer active, your payment will be refunded");
        }

        List<Seat> seats = seatRepository.lockByBooking(booking.getId());

        if (booking.getHoldExpiresAt().isBefore(LocalDateTime.now())) {
            seats.forEach(bookingService::release);
            booking.setStatus(BookingStatus.EXPIRED);
            throw reject(payment, PaymentStatus.REFUND_PENDING, "Hold expired before verification",
                    HttpStatus.GONE, "Your hold expired, your payment will be refunded");
        }

        BigDecimal seatTotal = seats.stream().map(Seat::getPrice).reduce(BigDecimal.ZERO, BigDecimal::add);
        boolean seatsInvalid = seats.isEmpty()
                || seatTotal.compareTo(booking.getTotalAmount()) != 0
                || seats.stream().anyMatch(s -> s.getStatus() != SeatStatus.HELD);
        if (seatsInvalid) {
            throw reject(payment, PaymentStatus.REFUND_PENDING, "Seats are no longer held for this booking",
                    HttpStatus.CONFLICT, "Seats are no longer held, your payment will be refunded");
        }

        for (Seat seat : seats) {
            seat.setStatus(SeatStatus.BOOKED);
            seat.setHoldExpiresAt(null);
        }
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setHoldExpiresAt(null);
        booking.setSeats(seats);

        payment.setStatus(PaymentStatus.PAID);
        payment.setPaidAt(LocalDateTime.now());

        return bookingService.toResponse(booking);
    }

    private ApiException reject(Payment payment, PaymentStatus status, String reason,
                                HttpStatus http, String message) {
        payment.setStatus(status);
        payment.setFailureReason(reason);
        return new ApiException(http, message);
    }
}