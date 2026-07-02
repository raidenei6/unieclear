-- Remove unique constraint to allow multiple members with same position in an organization
ALTER TABLE executive_board DROP CONSTRAINT IF EXISTS executive_board_org_position_unique;
