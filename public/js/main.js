console.log("Bus Booking Website Loaded");

async function refreshSeatStatus() {
    const scheduleId = document.body.dataset.scheduleId;

    if (!scheduleId) return;

    try {
        const response = await fetch(
            `/api/buses/seat-status/${encodeURIComponent(scheduleId)}`
        );

        if (!response.ok) return;

        const data = await response.json();

        if (!data.success) return;

        data.seats.forEach(latestSeat => {
            const button = document.querySelector(
                `.seat[data-seat-id="${latestSeat.seat_id}"]`
            );

            if (!button) return;

            // Preserve the current user's visual selection
            const wasSelected = button.classList.contains("selected");

            button.classList.remove(
                "available", "selected", "locked", "booked", "blocked"
            );

            if (latestSeat.status === "BOOKED") {
                button.classList.add("booked");
                button.disabled = true;
            } else if (latestSeat.status === "LOCKED") {
                button.classList.add("locked");
                button.disabled = true;
            } else if (latestSeat.status === "AVAILABLE") {
                button.classList.add(
                    wasSelected ? "selected" : "available"
                );
                button.disabled = false;
            } else {
                button.classList.add("blocked");
                button.disabled = true;
            }
        });
    } catch (error) {
        console.error("Seat refresh failed:", error);
    }
}

if (document.body.dataset.scheduleId) {
    refreshSeatStatus();
    setInterval(refreshSeatStatus, 5000);
}