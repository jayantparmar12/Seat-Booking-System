package com.jayant.backend;

import com.jayant.backend.dto.HoldRequest;
import com.jayant.backend.dto.ShowRequest;
import com.jayant.backend.entity.Role;
import com.jayant.backend.entity.Seat;
import com.jayant.backend.entity.SeatStatus;
import com.jayant.backend.entity.User;
import com.jayant.backend.exception.ApiException;
import com.jayant.backend.repository.SeatRepository;
import com.jayant.backend.repository.UserRepository;
import com.jayant.backend.service.BookingService;
import com.jayant.backend.service.ShowService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.IntFunction;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
@ActiveProfiles("test")
class ConcurrentBookingTest {

    private static final int THREADS = 50;

    @Autowired
    private BookingService bookingService;
    @Autowired
    private ShowService showService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private SeatRepository seatRepository;

    @Test
    void fiftyUsersCompeteForOneSeat_onlyOneWins() throws Exception {
        Long showId = createShow();
        Long seatId = seatRepository.findByShowIdOrderByIdAsc(showId).get(0).getId();
        List<String> emails = createUsers(THREADS);

        int[] result = runConcurrently(emails, i -> new HoldRequest(showId, List.of(seatId)));

        System.out.printf("RESULT: success=%d, rejected=%d, errors=%d%n", result[0], result[1], result[2]);
        assertEquals(1, result[0]);
        assertEquals(THREADS - 1, result[1]);
        assertEquals(0, result[2]);
        assertEquals(SeatStatus.HELD, seatRepository.findById(seatId).orElseThrow().getStatus());
    }

    @Test
    void overlappingSeatsInOppositeOrder_noDeadlock_onlyOneWins() throws Exception {
        Long showId = createShow();
        List<Seat> seats = seatRepository.findByShowIdOrderByIdAsc(showId);
        Long first = seats.get(0).getId();
        Long second = seats.get(1).getId();
        List<String> emails = createUsers(THREADS);

        int[] result = runConcurrently(emails, i -> i % 2 == 0
                ? new HoldRequest(showId, List.of(first, second))
                : new HoldRequest(showId, List.of(second, first)));

        System.out.printf("RESULT: success=%d, rejected=%d, errors=%d%n", result[0], result[1], result[2]);
        assertEquals(1, result[0]);
        assertEquals(THREADS - 1, result[1]);
        assertEquals(0, result[2]);
    }

    private Long createShow() {
        return showService.create(new ShowRequest(
                "Concurrency Show " + UUID.randomUUID(),
                "Test Venue",
                LocalDateTime.now().plusDays(1),
                1,
                5,
                new BigDecimal("100"))).id();
    }

    private List<String> createUsers(int count) {
        List<String> emails = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            String email = "user" + i + "-" + UUID.randomUUID() + "@test.com";
            userRepository.save(User.builder()
                    .name("User " + i)
                    .email(email)
                    .password("not-used")
                    .role(Role.USER)
                    .build());
            emails.add(email);
        }
        return emails;
    }

    private int[] runConcurrently(List<String> emails, IntFunction<HoldRequest> request) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(emails.size());
        CountDownLatch ready = new CountDownLatch(emails.size());
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger success = new AtomicInteger();
        AtomicInteger rejected = new AtomicInteger();
        AtomicInteger errors = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();

        for (int i = 0; i < emails.size(); i++) {
            final int index = i;
            futures.add(pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    bookingService.hold(emails.get(index), request.apply(index));
                    success.incrementAndGet();
                } catch (ApiException e) {
                    rejected.incrementAndGet();
                } catch (Exception e) {
                    errors.incrementAndGet();
                    e.printStackTrace();
                }
            }));
        }

        ready.await();
        start.countDown();
        for (Future<?> f : futures) {
            f.get(60, TimeUnit.SECONDS);
        }
        pool.shutdown();
        return new int[]{success.get(), rejected.get(), errors.get()};
    }
}