--
-- PostgreSQL database dump
--

\restrict jU1f6e853Gd2M5Y7JgTJs3jCgfyosGlR5HXy53ZBAfUzGvJxvr0fKRqNP3hHkYX

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.6

-- Started on 2025-11-03 09:15:14

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 5 (class 2615 OID 2200)
-- Name: public; Type: SCHEMA; Schema: -; Owner: pg_database_owner
--

CREATE SCHEMA public;


ALTER SCHEMA public OWNER TO pg_database_owner;

--
-- TOC entry 4979 (class 0 OID 0)
-- Dependencies: 5
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: pg_database_owner
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- TOC entry 909 (class 1247 OID 16861)
-- Name: currencycode; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.currencycode AS ENUM (
    'USD',
    'EUR'
);


ALTER TYPE public.currencycode OWNER TO postgres;

--
-- TOC entry 912 (class 1247 OID 16866)
-- Name: money2dp; Type: DOMAIN; Schema: public; Owner: postgres
--

CREATE DOMAIN public.money2dp AS numeric(20,2)
	CONSTRAINT money2dp_check CHECK ((VALUE = round(VALUE, 2)));


ALTER DOMAIN public.money2dp OWNER TO postgres;

--
-- TOC entry 258 (class 1255 OID 16961)
-- Name: applyledgertobalances(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.applyledgertobalances() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE account SET balance = balance + NEW.amount WHERE id = NEW.accountid;
    INSERT INTO ledgerbalance(accountid, lasttxid, balance, updatedat)
      VALUES (NEW.accountid, NEW.transactionid, (SELECT balance FROM account WHERE id = NEW.accountid), now())
      ON CONFLICT (accountid) DO UPDATE SET
        lasttxid = EXCLUDED.lasttxid,
        balance = EXCLUDED.balance,
        updatedat = now();
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE account SET balance = balance - OLD.amount + NEW.amount WHERE id = NEW.accountid;
    UPDATE ledgerbalance SET lasttxid = NEW.transactionid, balance = (SELECT balance FROM account WHERE id = NEW.accountid), updatedat = now()
      WHERE accountid = NEW.accountid;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE account SET balance = balance - OLD.amount WHERE id = OLD.accountid;
    UPDATE ledgerbalance SET lasttxid = OLD.transactionid, balance = (SELECT balance FROM account WHERE id = OLD.accountid), updatedat = now()
      WHERE accountid = OLD.accountid;
  END IF;
  RETURN NULL;
END;$$;


ALTER FUNCTION public.applyledgertobalances() OWNER TO postgres;

--
-- TOC entry 234 (class 1255 OID 16967)
-- Name: createexchange(bigint, bigint, public.currencycode, public.money2dp, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.createexchange(pusdaccountid bigint, peuraccountid bigint, pfromcurrency public.currencycode, pamount public.money2dp, pdescription text DEFAULT 'exchange'::text) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
DECLARE
  txid bigint;
  fromuid bigint;
  touid bigint;
  usdtoeur numeric := 0.92;
  eurtousd numeric := 1/0.92;
  creditamount money2dp;
BEGIN
  IF pamount <= 0 THEN
    RAISE EXCEPTION 'Amount must be positive';
  END IF;
  SELECT userid INTO fromuid FROM account WHERE id = pusdaccountid;
  SELECT userid INTO touid FROM account WHERE id = peuraccountid;
  IF fromuid IS NULL OR touid IS NULL OR fromuid <> touid THEN
    RAISE EXCEPTION 'Both accounts must belong to the same user';
  END IF;

  IF pfromcurrency = 'USD' THEN
    creditamount := round(pamount * usdtoeur, 2);
    INSERT INTO transaction(userid, type, description, metadata)
    VALUES (fromuid, 'exchange', pdescription, jsonb_build_object('rate', usdtoeur, 'from', 'USD', 'to', 'EUR'))
    RETURNING id INTO txid;
    INSERT INTO ledger(transactionid, accountid, amount) VALUES
      (txid, pusdaccountid, -pamount),
      (txid, peuraccountid, creditamount);
  ELSIF pfromcurrency = 'EUR' THEN
    creditamount := round(pamount * eurtousd, 2);
    INSERT INTO transaction(userid, type, description, metadata)
    VALUES (fromuid, 'exchange', pdescription, jsonb_build_object('rate', eurtousd, 'from', 'EUR', 'to', 'USD'))
    RETURNING id INTO txid;
    INSERT INTO ledger(transactionid, accountid, amount) VALUES
      (txid, peuraccountid, -pamount),
      (txid, pusdaccountid, creditamount);
  ELSE
    RAISE EXCEPTION 'Unsupported currency: %', pfromcurrency;
  END IF;

  RETURN txid;
END;$$;


ALTER FUNCTION public.createexchange(pusdaccountid bigint, peuraccountid bigint, pfromcurrency public.currencycode, pamount public.money2dp, pdescription text) OWNER TO postgres;

--
-- TOC entry 287 (class 1255 OID 16966)
-- Name: createtransfer(bigint, bigint, public.money2dp, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.createtransfer(pfromaccountid bigint, ptoaccountid bigint, pamount public.money2dp, pdescription text DEFAULT 'transfer'::text) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
DECLARE
  txid bigint;
  curfrom currencycode;
  curto currencycode;
BEGIN
  IF pamount <= 0 THEN
    RAISE EXCEPTION 'Amount must be positive';
  END IF;

  SELECT currency INTO curfrom FROM account WHERE id = pfromaccountid;
  SELECT currency INTO curto FROM account WHERE id = ptoaccountid;
  IF curfrom IS NULL OR curto IS NULL THEN
    RAISE EXCEPTION 'Invalid accounts provided';
  END IF;
  IF curfrom <> curto THEN
    RAISE EXCEPTION 'Currency mismatch for transfer (% <> %)', curfrom, curto;
  END IF;

  INSERT INTO transaction(userid, type, description)
  VALUES ((SELECT userid FROM account WHERE id = pfromaccountid), 'transfer', pdescription)
  RETURNING id INTO txid;

  INSERT INTO ledger(transactionid, accountid, amount) VALUES
    (txid, pfromaccountid, -pamount),
    (txid, ptoaccountid, pamount);

  RETURN txid;
END;$$;


ALTER FUNCTION public.createtransfer(pfromaccountid bigint, ptoaccountid bigint, pamount public.money2dp, pdescription text) OWNER TO postgres;

--
-- TOC entry 259 (class 1255 OID 16963)
-- Name: preventnegativebalances(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.preventnegativebalances() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  accbalance money2dp;
  accid bigint;
BEGIN
  IF TG_OP = 'INSERT' THEN
    accid := NEW.accountid;
  ELSE
    accid := COALESCE(NEW.accountid, OLD.accountid);
  END IF;

  SELECT balance INTO accbalance FROM account WHERE id = accid FOR UPDATE;
  IF accbalance < 0.00 THEN
    RAISE EXCEPTION 'Insufficient funds on account % (balance %)', accid, accbalance;
  END IF;
  RETURN NULL;
END;$$;


ALTER FUNCTION public.preventnegativebalances() OWNER TO postgres;

--
-- TOC entry 282 (class 1255 OID 16957)
-- Name: settimestamp(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.settimestamp() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updatedat = now();
  RETURN NEW;
END;$$;


ALTER FUNCTION public.settimestamp() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 221 (class 1259 OID 16882)
-- Name: account; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.account (
    id bigint NOT NULL,
    userid bigint NOT NULL,
    currency public.currencycode NOT NULL,
    balance public.money2dp DEFAULT 0.00 NOT NULL,
    createdat timestamp with time zone DEFAULT now() NOT NULL,
    updatedat timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.account OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 16881)
-- Name: account_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.account_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.account_id_seq OWNER TO postgres;

--
-- TOC entry 4980 (class 0 OID 0)
-- Dependencies: 220
-- Name: account_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.account_id_seq OWNED BY public.account.id;


--
-- TOC entry 225 (class 1259 OID 16918)
-- Name: ledger; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ledger (
    id bigint NOT NULL,
    transactionid bigint NOT NULL,
    accountid bigint NOT NULL,
    amount public.money2dp NOT NULL,
    createdat timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.ledger OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 16917)
-- Name: ledger_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.ledger_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.ledger_id_seq OWNER TO postgres;

--
-- TOC entry 4981 (class 0 OID 0)
-- Dependencies: 224
-- Name: ledger_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.ledger_id_seq OWNED BY public.ledger.id;


--
-- TOC entry 226 (class 1259 OID 16938)
-- Name: ledgerbalance; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ledgerbalance (
    accountid bigint NOT NULL,
    lasttxid bigint,
    balance public.money2dp DEFAULT 0.00 NOT NULL,
    updatedat timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.ledgerbalance OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 16901)
-- Name: transaction; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.transaction (
    id bigint NOT NULL,
    userid bigint NOT NULL,
    type text NOT NULL,
    description text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    createdat timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT transaction_type_check CHECK ((type = ANY (ARRAY['transfer'::text, 'exchange'::text])))
);


ALTER TABLE public.transaction OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 16900)
-- Name: transaction_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.transaction_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.transaction_id_seq OWNER TO postgres;

--
-- TOC entry 4982 (class 0 OID 0)
-- Dependencies: 222
-- Name: transaction_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.transaction_id_seq OWNED BY public.transaction.id;


--
-- TOC entry 219 (class 1259 OID 16869)
-- Name: user; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."user" (
    id bigint NOT NULL,
    email public.citext NOT NULL,
    passwordhash text NOT NULL,
    displayname text NOT NULL,
    createdat timestamp with time zone DEFAULT now() NOT NULL,
    updatedat timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public."user" OWNER TO postgres;

--
-- TOC entry 218 (class 1259 OID 16868)
-- Name: user_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.user_id_seq OWNER TO postgres;

--
-- TOC entry 4983 (class 0 OID 0)
-- Dependencies: 218
-- Name: user_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.user_id_seq OWNED BY public."user".id;


--
-- TOC entry 228 (class 1259 OID 16979)
-- Name: vaccountreconciliation; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vaccountreconciliation AS
 SELECT a.id AS accountid,
    a.userid,
    a.currency,
    a.balance AS accountbalance,
    COALESCE(l.sumledger, 0.00) AS ledgersum,
    ((a.balance)::numeric - COALESCE(l.sumledger, 0.00)) AS delta
   FROM (public.account a
     LEFT JOIN ( SELECT ledger.accountid,
            round(sum((ledger.amount)::numeric), 2) AS sumledger
           FROM public.ledger
          GROUP BY ledger.accountid) l ON ((l.accountid = a.id)));


ALTER VIEW public.vaccountreconciliation OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 16975)
-- Name: vledgertxsums; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.vledgertxsums AS
 SELECT transactionid,
    round(sum((amount)::numeric), 2) AS sumamount
   FROM public.ledger
  GROUP BY transactionid;


ALTER VIEW public.vledgertxsums OWNER TO postgres;

--
-- TOC entry 4773 (class 2604 OID 16885)
-- Name: account id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account ALTER COLUMN id SET DEFAULT nextval('public.account_id_seq'::regclass);


--
-- TOC entry 4780 (class 2604 OID 16921)
-- Name: ledger id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ledger ALTER COLUMN id SET DEFAULT nextval('public.ledger_id_seq'::regclass);


--
-- TOC entry 4777 (class 2604 OID 16904)
-- Name: transaction id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction ALTER COLUMN id SET DEFAULT nextval('public.transaction_id_seq'::regclass);


--
-- TOC entry 4770 (class 2604 OID 16872)
-- Name: user id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."user" ALTER COLUMN id SET DEFAULT nextval('public.user_id_seq'::regclass);


--
-- TOC entry 4968 (class 0 OID 16882)
-- Dependencies: 221
-- Data for Name: account; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.account (id, userid, currency, balance, createdat, updatedat) FROM stdin;
2	2	USD	1000.00	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
3	3	USD	1000.00	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
4	1	EUR	500.00	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
5	2	EUR	500.00	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
6	3	EUR	500.00	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
8	4	EUR	500.00	2025-11-03 07:53:11.658847+02	2025-11-03 07:53:11.658847+02
7	4	USD	980.00	2025-11-03 07:53:11.658847+02	2025-11-03 08:43:30.687382+02
1	1	USD	1020.00	2025-11-03 07:39:34.397352+02	2025-11-03 08:43:30.687382+02
\.


--
-- TOC entry 4972 (class 0 OID 16918)
-- Dependencies: 225
-- Data for Name: ledger; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ledger (id, transactionid, accountid, amount, createdat) FROM stdin;
1	1	7	-10.00	2025-11-03 07:55:30.726837+02
2	1	7	10.00	2025-11-03 07:55:30.726837+02
3	2	7	-20.00	2025-11-03 08:29:48.588144+02
4	2	7	20.00	2025-11-03 08:29:48.588144+02
5	3	7	-20.00	2025-11-03 08:43:30.687382+02
6	3	1	20.00	2025-11-03 08:43:30.687382+02
\.


--
-- TOC entry 4973 (class 0 OID 16938)
-- Dependencies: 226
-- Data for Name: ledgerbalance; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ledgerbalance (accountid, lasttxid, balance, updatedat) FROM stdin;
7	3	980.00	2025-11-03 08:43:30.687382+02
1	3	1020.00	2025-11-03 08:43:30.687382+02
\.


--
-- TOC entry 4970 (class 0 OID 16901)
-- Dependencies: 223
-- Data for Name: transaction; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.transaction (id, userid, type, description, metadata, createdat) FROM stdin;
1	4	transfer	Transfer to account 7	{}	2025-11-03 07:55:30.726837+02
2	4	transfer	Transfer to account 7	{}	2025-11-03 08:29:48.588144+02
3	4	transfer	Transfer to alice@example.com	{}	2025-11-03 08:43:30.687382+02
\.


--
-- TOC entry 4966 (class 0 OID 16869)
-- Dependencies: 219
-- Data for Name: user; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."user" (id, email, passwordhash, displayname, createdat, updatedat) FROM stdin;
1	alice@example.com	$2b$10$alicehashplaceholder	Alice	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
2	bob@example.com	$2b$10$bobhashplaceholder	Bob	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
3	carol@example.com	$2b$10$carolhashplaceholder	Carol	2025-11-03 07:39:34.397352+02	2025-11-03 07:39:34.397352+02
4	support@lupievents.co.za	$2a$10$BW8mP1SBFGgMGH3/Yzscje1xUWHW8B2s.5vXUFvbmqggax3H3Hlrm	David	2025-11-03 07:53:11.651559+02	2025-11-03 07:53:11.651559+02
\.


--
-- TOC entry 4984 (class 0 OID 0)
-- Dependencies: 220
-- Name: account_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.account_id_seq', 8, true);


--
-- TOC entry 4985 (class 0 OID 0)
-- Dependencies: 224
-- Name: ledger_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.ledger_id_seq', 6, true);


--
-- TOC entry 4986 (class 0 OID 0)
-- Dependencies: 222
-- Name: transaction_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.transaction_id_seq', 3, true);


--
-- TOC entry 4987 (class 0 OID 0)
-- Dependencies: 218
-- Name: user_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.user_id_seq', 4, true);


--
-- TOC entry 4790 (class 2606 OID 16892)
-- Name: account account_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);


--
-- TOC entry 4792 (class 2606 OID 16894)
-- Name: account account_userid_currency_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_userid_currency_key UNIQUE (userid, currency);


--
-- TOC entry 4803 (class 2606 OID 16926)
-- Name: ledger ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ledger
    ADD CONSTRAINT ledger_pkey PRIMARY KEY (id);


--
-- TOC entry 4806 (class 2606 OID 16946)
-- Name: ledgerbalance ledgerbalance_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ledgerbalance
    ADD CONSTRAINT ledgerbalance_pkey PRIMARY KEY (accountid);


--
-- TOC entry 4798 (class 2606 OID 16911)
-- Name: transaction transaction_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction
    ADD CONSTRAINT transaction_pkey PRIMARY KEY (id);


--
-- TOC entry 4786 (class 2606 OID 16880)
-- Name: user user_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."user"
    ADD CONSTRAINT user_email_key UNIQUE (email);


--
-- TOC entry 4788 (class 2606 OID 16878)
-- Name: user user_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."user"
    ADD CONSTRAINT user_pkey PRIMARY KEY (id);


--
-- TOC entry 4793 (class 1259 OID 16969)
-- Name: idxaccountscurrency; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idxaccountscurrency ON public.account USING btree (currency);


--
-- TOC entry 4794 (class 1259 OID 16968)
-- Name: idxaccountsuser; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idxaccountsuser ON public.account USING btree (userid);


--
-- TOC entry 4799 (class 1259 OID 16973)
-- Name: idxledgeraccount; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idxledgeraccount ON public.ledger USING btree (accountid);


--
-- TOC entry 4800 (class 1259 OID 16974)
-- Name: idxledgercreated; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idxledgercreated ON public.ledger USING btree (createdat DESC);


--
-- TOC entry 4801 (class 1259 OID 16972)
-- Name: idxledgertx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idxledgertx ON public.ledger USING btree (transactionid);


--
-- TOC entry 4795 (class 1259 OID 16971)
-- Name: idxtransactionstypecreated; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idxtransactionstypecreated ON public.transaction USING btree (type, createdat DESC);


--
-- TOC entry 4796 (class 1259 OID 16970)
-- Name: idxtransactionsuser; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idxtransactionsuser ON public.transaction USING btree (userid);


--
-- TOC entry 4804 (class 1259 OID 16937)
-- Name: uqledgertxaccountamount; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX uqledgertxaccountamount ON public.ledger USING btree (transactionid, accountid, amount);


--
-- TOC entry 4815 (class 2620 OID 16962)
-- Name: ledger ledgerapplybalances; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER ledgerapplybalances AFTER INSERT OR DELETE OR UPDATE ON public.ledger FOR EACH ROW EXECUTE FUNCTION public.applyledgertobalances();


--
-- TOC entry 4814 (class 2620 OID 16959)
-- Name: account settimestampaccount; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER settimestampaccount BEFORE UPDATE ON public.account FOR EACH ROW EXECUTE FUNCTION public.settimestamp();


--
-- TOC entry 4817 (class 2620 OID 16960)
-- Name: ledgerbalance settimestampledgerbalance; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER settimestampledgerbalance BEFORE UPDATE ON public.ledgerbalance FOR EACH ROW EXECUTE FUNCTION public.settimestamp();


--
-- TOC entry 4813 (class 2620 OID 16958)
-- Name: user settimestampuser; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER settimestampuser BEFORE UPDATE ON public."user" FOR EACH ROW EXECUTE FUNCTION public.settimestamp();


--
-- TOC entry 4816 (class 2620 OID 16964)
-- Name: ledger tpreventnegative; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE CONSTRAINT TRIGGER tpreventnegative AFTER INSERT OR DELETE OR UPDATE ON public.ledger DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.preventnegativebalances();


--
-- TOC entry 4807 (class 2606 OID 16895)
-- Name: account account_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_userid_fkey FOREIGN KEY (userid) REFERENCES public."user"(id) ON DELETE CASCADE;


--
-- TOC entry 4809 (class 2606 OID 16932)
-- Name: ledger ledger_accountid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ledger
    ADD CONSTRAINT ledger_accountid_fkey FOREIGN KEY (accountid) REFERENCES public.account(id) ON DELETE RESTRICT;


--
-- TOC entry 4810 (class 2606 OID 16927)
-- Name: ledger ledger_transactionid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ledger
    ADD CONSTRAINT ledger_transactionid_fkey FOREIGN KEY (transactionid) REFERENCES public.transaction(id) ON DELETE CASCADE;


--
-- TOC entry 4811 (class 2606 OID 16947)
-- Name: ledgerbalance ledgerbalance_accountid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ledgerbalance
    ADD CONSTRAINT ledgerbalance_accountid_fkey FOREIGN KEY (accountid) REFERENCES public.account(id) ON DELETE CASCADE;


--
-- TOC entry 4812 (class 2606 OID 16952)
-- Name: ledgerbalance ledgerbalance_lasttxid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ledgerbalance
    ADD CONSTRAINT ledgerbalance_lasttxid_fkey FOREIGN KEY (lasttxid) REFERENCES public.transaction(id);


--
-- TOC entry 4808 (class 2606 OID 16912)
-- Name: transaction transaction_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction
    ADD CONSTRAINT transaction_userid_fkey FOREIGN KEY (userid) REFERENCES public."user"(id) ON DELETE SET NULL;


-- Completed on 2025-11-03 09:15:15

--
-- PostgreSQL database dump complete
--

\unrestrict jU1f6e853Gd2M5Y7JgTJs3jCgfyosGlR5HXy53ZBAfUzGvJxvr0fKRqNP3hHkYX

