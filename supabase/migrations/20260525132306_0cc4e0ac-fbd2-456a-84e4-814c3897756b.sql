
-- Bookings: force total_price=0 at insert
DROP POLICY IF EXISTS "Clients create their bookings" ON public.bookings;
CREATE POLICY "Clients create their bookings"
ON public.bookings
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = client_id
  AND total_price = 0
  AND status = 'pending'::booking_status
);

-- Tickets: force price fields = 0 at insert
DROP POLICY IF EXISTS "Users can create their own tickets" ON public.tickets;
CREATE POLICY "Users can create their own tickets"
ON public.tickets
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND status = 'pending'::ticket_status
  AND total_price = 0
  AND unit_price = 0
  AND quantity > 0
  AND quantity <= 50
);
