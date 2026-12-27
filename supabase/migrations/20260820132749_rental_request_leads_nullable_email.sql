-- Rental-request leads accept either email or WhatsApp (celular) — not
-- both required, unlike the guide/owner forms which still require email.
alter table leads alter column email drop not null;
