package com.jayant.backend.repository;

import com.jayant.backend.entity.Payment;
import com.jayant.backend.entity.PaymentStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.gatewayOrderId = :orderId")
    Optional<Payment> lockByGatewayOrderId(@Param("orderId") String orderId);

    boolean existsByGatewayPaymentId(String gatewayPaymentId);

    boolean existsByBookingShowIdAndStatusIn(Long showId, Collection<PaymentStatus> statuses);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Payment p where p.booking.id in (select b.id from Booking b where b.show.id = :showId)")
    void deleteAllByShowId(@Param("showId") Long showId);
}