-- Reference queries: the player reads them in the solution once the case is over. One per objective; the last one returns one row and one column.

-- objective: main
-- Two steps: the ticket gives the plate, the plate gives the owner.
SELECT plate
FROM parking_tickets
WHERE street = 'Pawn Street'
  AND offence = 'blocking a driveway';

SELECT owner
FROM vehicles
WHERE plate = 'ASH-5518';
