use bus;
-- =========================================
-- USERS
-- =========================================
use bus;
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- =========================================
-- ADMINS
-- =========================================

CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- =========================================
-- BUSES
-- =========================================

CREATE TABLE IF NOT EXISTS buses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_number VARCHAR(50) UNIQUE NOT NULL,
    bus_name VARCHAR(100) NOT NULL,
    bus_type VARCHAR(50) NOT NULL,
    total_seats INT NOT NULL,
    operator_name VARCHAR(100),
    status ENUM('ACTIVE', 'INACTIVE') DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- =========================================
-- ROUTES
-- =========================================

CREATE TABLE IF NOT EXISTS routes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    source VARCHAR(100) NOT NULL,
    destination VARCHAR(100) NOT NULL,
    distance_km DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- =========================================
-- BUS SCHEDULES
-- =========================================

CREATE TABLE IF NOT EXISTS schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,

    bus_id INT NOT NULL,
    route_id INT NOT NULL,

    journey_date DATE NOT NULL,
    departure_time TIME NOT NULL,
    arrival_time TIME NOT NULL,

    fare DECIMAL(10,2) NOT NULL,

    status ENUM(
        'SCHEDULED',
        'RUNNING',
        'COMPLETED',
        'CANCELLED'
    ) DEFAULT 'SCHEDULED',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (bus_id)
        REFERENCES buses(id)
        ON DELETE CASCADE,

    FOREIGN KEY (route_id)
        REFERENCES routes(id)
        ON DELETE CASCADE
);


-- =========================================
-- SEATS
-- =========================================

CREATE TABLE IF NOT EXISTS seats (
    id INT AUTO_INCREMENT PRIMARY KEY,

    bus_id INT NOT NULL,

    seat_number VARCHAR(10) NOT NULL,

    seat_type ENUM(
        'WINDOW',
        'AISLE',
        'NORMAL'
    ) DEFAULT 'NORMAL',

    seat_status ENUM(
        'AVAILABLE',
        'BOOKED',
        'BLOCKED'
    ) DEFAULT 'AVAILABLE',

    FOREIGN KEY (bus_id)
        REFERENCES buses(id)
        ON DELETE CASCADE,

    UNIQUE (bus_id, seat_number)
);


-- =========================================
-- BOOKINGS
-- =========================================

CREATE TABLE IF NOT EXISTS bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,

    booking_reference VARCHAR(50) UNIQUE NOT NULL,

    user_id INT NOT NULL,
    schedule_id INT NOT NULL,

    total_amount DECIMAL(10,2) NOT NULL,

    booking_status ENUM(
        'PENDING',
        'CONFIRMED',
        'CANCELLED'
    ) DEFAULT 'PENDING',

    payment_status ENUM(
        'PENDING',
        'PAID',
        'FAILED',
        'REFUNDED'
    ) DEFAULT 'PENDING',

    booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (schedule_id)
        REFERENCES schedules(id)
        ON DELETE CASCADE
);


-- =========================================
-- BOOKING SEATS
-- =========================================

CREATE TABLE IF NOT EXISTS booking_seats (
    id INT AUTO_INCREMENT PRIMARY KEY,

    booking_id INT NOT NULL,
    seat_id INT NOT NULL,

    FOREIGN KEY (booking_id)
        REFERENCES bookings(id)
        ON DELETE CASCADE,

    FOREIGN KEY (seat_id)
        REFERENCES seats(id)
        ON DELETE CASCADE,

    UNIQUE (booking_id, seat_id)
);


-- =========================================
-- PASSENGERS
-- =========================================

CREATE TABLE IF NOT EXISTS passengers (
    id INT AUTO_INCREMENT PRIMARY KEY,

    booking_id INT NOT NULL,

    name VARCHAR(100) NOT NULL,
    age INT NOT NULL,

    gender ENUM(
        'MALE',
        'FEMALE',
        'OTHER'
    ) NOT NULL,

    phone VARCHAR(20),

    FOREIGN KEY (booking_id)
        REFERENCES bookings(id)
        ON DELETE CASCADE
);


-- =========================================
-- PAYMENTS
-- =========================================

CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,

    booking_id INT NOT NULL,

    payment_id VARCHAR(150),
    order_id VARCHAR(150),

    amount DECIMAL(10,2) NOT NULL,

    payment_method VARCHAR(50),

    payment_status ENUM(
        'PENDING',
        'SUCCESS',
        'FAILED',
        'REFUNDED'
    ) DEFAULT 'PENDING',

    paid_at TIMESTAMP NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (booking_id)
        REFERENCES bookings(id)
        ON DELETE CASCADE
);


-- =========================================
-- SAMPLE BUSES
-- =========================================
use bus;
DESCRIBE buses;
INSERT INTO buses
(bus_number, bus_name, bus_type, total_seats, operator_name)
VALUES
('WB01A1234', 'Express Travels', 'AC Sleeper', 40, 'Express Travels'),
('WB02B5678', 'Green Line', 'AC Seater', 45, 'Green Line Travels'),
('JH05C9876', 'Royal Bus', 'Non-AC Seater', 40, 'Royal Travels');

select*from buses;
-- =========================================
-- SAMPLE ROUTES
-- =========================================
use bus;
DESCRIBE routes;
INSERT INTO routes
(source, destination, distance_km)
VALUES
('Durgapur', 'Kolkata', 170),
('Durgapur', 'Ranchi', 260),
('Kolkata', 'Durgapur', 170);
use bus;
describe routes;
INSERT INTO routes
(source, destination, distance_km)
VALUES
('Durgapur', 'Siliguri', 580);


use bus;
DESCRIBE schedules;
-- =========================================
-- SAMPLE SCHEDULES
-- =========================================

INSERT INTO schedules
(bus_id, route_id, journey_date, departure_time, arrival_time, fare)
VALUES
(1, 1, '2026-12-10', '08:00:00', '12:30:00', 650),
(2, 1, '2026-12-10', '10:00:00', '14:30:00', 550),
(3, 3, '2026-12-10', '07:30:00', '14:00:00', 700);

use bus;
DESCRIBE seats;
-- =========================================
-- SEATS FOR BUS 1
-- =========================================

INSERT INTO seats
(bus_id, seat_number, seat_type)
VALUES
(1, 'A1', 'WINDOW'),
(1, 'A2', 'WINDOW'),
(1, 'A3', 'AISLE'),
(1, 'A4', 'AISLE'),
(1, 'B1', 'WINDOW'),
(1, 'B2', 'WINDOW'),
(1, 'B3', 'AISLE'),
(1, 'B4', 'AISLE'),
(1, 'C1', 'WINDOW'),
(1, 'C2', 'WINDOW'),
(1, 'C3', 'AISLE'),
(1, 'C4', 'AISLE'),
(1, 'D1', 'WINDOW'),
(1, 'D2', 'WINDOW'),
(1, 'D3', 'AISLE'),
(1, 'D4', 'AISLE');

use bus;
DESCRIBE seats;
-- =========================================
-- SEATS FOR BUS 2
-- =========================================

INSERT INTO seats
(bus_id, seat_number, seat_type)
VALUES
(2, 'A1', 'WINDOW'),
(2, 'A2', 'WINDOW'),
(2, 'A3', 'AISLE'),
(2, 'A4', 'AISLE'),
(2, 'B1', 'WINDOW'),
(2, 'B2', 'WINDOW'),
(2, 'B3', 'AISLE'),
(2, 'B4', 'AISLE'),
(2, 'C1', 'WINDOW'),
(2, 'C2', 'WINDOW'),
(2, 'C3', 'AISLE'),
(2, 'C4', 'AISLE');


-- =========================================
-- SEATS FOR BUS 3
-- =========================================
use bus;
DESCRIBE seats;
INSERT INTO seats
(bus_id, seat_number, seat_type)
VALUES
(3, 'A1', 'WINDOW'),
(3, 'A2', 'WINDOW'),
(3, 'A3', 'AISLE'),
(3, 'A4', 'AISLE'),
(3, 'B1', 'WINDOW'),
(3, 'B2', 'WINDOW'),
(3, 'B3', 'AISLE'),
(3, 'B4', 'AISLE'),
(3, 'C1', 'WINDOW'),
(3, 'C2', 'WINDOW'),
(3, 'C3', 'AISLE'),
(3, 'C4', 'AISLE');

use bus;
show TABLEs;

SELECT * FROM buses;

SELECT * FROM routes;

SELECT * FROM schedules;

use bus;
-- =========================================
-- SCHEDULE SEATS
-- =========================================

CREATE TABLE IF NOT EXISTS schedule_seats (
    id INT AUTO_INCREMENT PRIMARY KEY,

    schedule_id INT NOT NULL,
    seat_id INT NOT NULL,

    status ENUM(
        'AVAILABLE',
        'BOOKED',
        'BLOCKED'
    ) DEFAULT 'AVAILABLE',

    FOREIGN KEY (schedule_id)
        REFERENCES schedules(id)
        ON DELETE CASCADE,

    FOREIGN KEY (seat_id)
        REFERENCES seats(id)
        ON DELETE CASCADE,

    UNIQUE(schedule_id, seat_id)
);
INSERT INTO schedule_seats (schedule_id, seat_id)
SELECT schedules.id, seats.id
FROM schedules
JOIN seats
ON schedules.bus_id = seats.bus_id;

use bus;

CREATE TABLE IF NOT EXISTS bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,

    booking_reference VARCHAR(30) UNIQUE NOT NULL,

    schedule_id INT NOT NULL,

    passenger_name VARCHAR(100) NOT NULL,

    passenger_email VARCHAR(150) NOT NULL,

    passenger_phone VARCHAR(20) NOT NULL,

    selected_seats TEXT NOT NULL,

    total_amount DECIMAL(10,2) NOT NULL,

    booking_status ENUM(
        'PENDING',
        'CONFIRMED',
        'CANCELLED'
    ) DEFAULT 'PENDING',

    payment_status ENUM(
        'PENDING',
        'PAID',
        'FAILED'
    ) DEFAULT 'PENDING',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (schedule_id)
        REFERENCES schedules(id)
        ON DELETE CASCADE
);

use bus;

ALTER TABLE bookings
ADD COLUMN passenger_name VARCHAR(100) NULL AFTER schedule_id,
ADD COLUMN passenger_email VARCHAR(150) NULL AFTER passenger_name,
ADD COLUMN passenger_phone VARCHAR(20) NULL AFTER passenger_email,
ADD COLUMN selected_seats VARCHAR(255) NULL AFTER passenger_phone;

use bus;
ALTER TABLE bookings
MODIFY user_id INT NULL;

USE bus;

ALTER TABLE schedule_seats
ADD COLUMN locked_until DATETIME NULL;

use bus;
ALTER TABLE schedule_seats
MODIFY status ENUM(
    'AVAILABLE',
    'LOCKED',
    'BOOKED'
) DEFAULT 'AVAILABLE';
use bus;

insert into users(name,email,password)
values('Test User','test@gmail.com','123456');

use bus;
update buses
SET bus_type='AC Sleeper'
WHERE bus_name='Green Line';
use bus;

INSERT INTO admins (name, email, password)
VALUES (
    'Blue Bus Admin',
    'admin@bluebus.com',
    '$2b$10$QwUR4uNi/LUmsbL5IZcA4umX3/UtedIifQxFl7bCGBgpnDEC3k3ru'
);