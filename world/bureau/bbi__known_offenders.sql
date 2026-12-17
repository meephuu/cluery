-- Bureau-wide: the bureau's watchlist, the same in every case. A case may add rows with
-- data/bbi__known_offenders.sql (INSERTs only). Keep records away from any case's own crime, or the
-- offender becomes a red herring nothing rules out.
CREATE TABLE known_offenders (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  alias TEXT, -- street name, NULL if none
  dob TEXT NOT NULL,
  last_address TEXT NOT NULL,
  record TEXT NOT NULL -- past convictions, in short
);

INSERT INTO known_offenders (id, full_name, alias, dob, last_address, record) VALUES
  (1, 'Augustin Pelletier', 'The Notary', '1961-04-22', '12 Guildhall Lane', 'Forged deeds and wills (1998, 2011).'),
  (2, 'Rosalind Quaid', 'Ros', '1979-09-03', '58 Marquee Street', 'Card sharping on the riverboats (2009, 2014, 2020).'),
  (3, 'Thaddeus Brannock', NULL, '1955-12-11', '7 Signal Road', 'Insurance fraud: a warehouse fire (2003).'),
  (4, 'Lucinda Varga-Holm', 'Lucky', '1988-02-17', '140 Neon Row', 'Pickpocketing in Lanternside theatres (2012, 2016).'),
  (5, 'Barnaby Oakes', 'Bones', '1970-07-30', '33 Railway Terrace', 'Running an illegal betting ring (2006).'),
  (6, 'Cressida Fairweather', NULL, '1983-05-09', '9 Belvedere Road', 'Embezzlement from a Highcliff charity (2018).'),
  (7, 'Ignatius Rook', 'Iggy', '1992-10-01', '201 Plaza Lane', 'Counterfeit Sparrow Cards (2021).'),
  (8, 'Odile Marchbanks', 'Madame O', '1966-03-14', '4 Exchange Square', 'Bogus share scheme in Copper Row (2001, 2013).'),
  (9, 'Percy Dunleavy', NULL, '1975-08-25', '67 Foundry Lane', 'Selling forged parking permits (2017).'),
  (10, 'Seraphina Kell', 'Sera', '1990-11-19', '18 Velvet Lane', 'Blackmail of a city councillor (2019).'),
  (11, 'Horace Whitcombe', 'The Bishop', '1958-01-06', '91 Orchard Street', 'Smuggling untaxed spirits through Saltgate (1994, 2008).'),
  (12, 'Tobias Ferrante', 'Toby Tick', '1985-06-28', '25 Mint Street', 'Stealing from hotel rooms with copied key cards (2015).');
