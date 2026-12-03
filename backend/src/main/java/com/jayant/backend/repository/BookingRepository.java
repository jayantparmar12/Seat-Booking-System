package com.jayant.backend.repository;

import com.jayant.backend.entity.Booking;
import com.jayant.backend.entity.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Booking> findByStatusAndHoldExpiresAtBefore(BookingStatus status, LocalDateTime time);

    boolean existsByShowIdAndStatus(Long showId, BookingStatus status);

    boolean existsByShowIdAndStatusAndHoldExpiresAtAfter(Long showId, BookingStatus status, LocalDateTime time);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Booking b where b.show.id = :showId")
    void deleteAllByShowId(@Param("showId") Long showId);
}