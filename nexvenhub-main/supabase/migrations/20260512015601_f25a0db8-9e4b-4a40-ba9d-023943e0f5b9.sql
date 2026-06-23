
-- 1) Profiles: drop overly broad authenticated SELECT
DROP POLICY IF EXISTS "Authenticated can view public profile fields" ON public.profiles;

-- 2) Bookings: tighten client UPDATE to cancellations only
DROP POLICY IF EXISTS "Clients cancel their bookings" ON public.bookings;
CREATE POLICY "Clients cancel their bookings"
  ON public.bookings FOR UPDATE
  TO authenticated
  USING (auth.uid() = client_id AND status IN ('pending'::booking_status, 'accepted'::booking_status))
  WITH CHECK (auth.uid() = client_id AND status = 'cancelled'::booking_status);

-- 3) Tickets: enforce status='pending' on user inserts
DROP POLICY IF EXISTS "Users can create their own tickets" ON public.tickets;
CREATE POLICY "Users can create their own tickets"
  ON public.tickets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending'::ticket_status);
