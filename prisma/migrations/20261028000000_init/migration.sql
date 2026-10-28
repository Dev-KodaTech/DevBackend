-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "InvestmentStatus" AS ENUM ('ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "InvestmentOrigin" AS ENUM ('PURCHASE', 'REINVESTMENT');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('DEPOSIT', 'PURCHASE', 'REDEMPTION', 'REINVESTMENT');

-- CreateTable
CREATE TABLE "accounts" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "balance_cents" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investments" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "fifo_sequence" BIGINT NOT NULL,
    "purchased_at" TIMESTAMPTZ(3) NOT NULL,
    "invested_cents" BIGINT NOT NULL,
    "purchase_price_cents" BIGINT NOT NULL,
    "sats" BIGINT NOT NULL,
    "status" "InvestmentStatus" NOT NULL,
    "origin" "InvestmentOrigin" NOT NULL,
    "source_investment_id" UUID,
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "investments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "operation_id" UUID NOT NULL,
    "type" "LedgerEntryType" NOT NULL,
    "amount_cents" BIGINT NOT NULL,
    "sats" BIGINT,
    "price_cents" BIGINT,
    "investment_id" UUID,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_snapshots" (
    "id" UUID NOT NULL,
    "slot_at" TIMESTAMPTZ(3) NOT NULL,
    "buy_price_cents" BIGINT NOT NULL,
    "sell_price_cents" BIGINT NOT NULL,
    "quoted_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "quote_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "accounts_email_key" ON "accounts"("email");

-- CreateIndex
CREATE INDEX "investments_account_id_status_idx" ON "investments"("account_id", "status");

-- CreateIndex
CREATE INDEX "ledger_entries_account_id_occurred_at_idx" ON "ledger_entries"("account_id", "occurred_at");

-- CreateIndex
CREATE INDEX "ledger_entries_type_occurred_at_idx" ON "ledger_entries"("type", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "quote_snapshots_slot_at_key" ON "quote_snapshots"("slot_at");

-- AddForeignKey
ALTER TABLE "investments" ADD CONSTRAINT "investments_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investments" ADD CONSTRAINT "investments_source_investment_id_fkey" FOREIGN KEY ("source_investment_id") REFERENCES "investments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- SQL manual (regras que o schema do Prisma não expressa)
-- ---------------------------------------------------------------------------

-- Posição FIFO: gerada na compra e copiada no reinvestimento (FR-029)
CREATE SEQUENCE "investment_fifo_seq";

-- accounts
ALTER TABLE "accounts"
    ADD CONSTRAINT "accounts_balance_non_negative" CHECK ("balance_cents" >= 0);

-- investments
ALTER TABLE "investments"
    ADD CONSTRAINT "investments_sats_positive" CHECK ("sats" > 0),
    ADD CONSTRAINT "investments_invested_non_negative" CHECK ("invested_cents" >= 0),
    ADD CONSTRAINT "investments_invested_positive_on_purchase"
        CHECK ("invested_cents" > 0 OR "origin" = 'REINVESTMENT'),
    ADD CONSTRAINT "investments_purchase_price_positive" CHECK ("purchase_price_cents" > 0),
    -- obrigatório se origin = REINVESTMENT
    ADD CONSTRAINT "investments_source_matches_origin"
        CHECK (("origin" = 'REINVESTMENT') = ("source_investment_id" IS NOT NULL)),
    ADD CONSTRAINT "investments_closed_at_matches_status"
        CHECK (("status" = 'CLOSED') = ("closed_at" IS NOT NULL));

CREATE UNIQUE INDEX "investments_active_fifo_uq"
    ON "investments" ("account_id", "fifo_sequence")
    WHERE "status" = 'ACTIVE';

-- ledger_entries
ALTER TABLE "ledger_entries"
    ADD CONSTRAINT "ledger_entries_amount_valid"
        CHECK ("amount_cents" > 0 OR ("type" = 'REINVESTMENT' AND "amount_cents" >= 0)),
    ADD CONSTRAINT "ledger_entries_sats_matches_type"
        CHECK (("type" = 'DEPOSIT') = ("sats" IS NULL)),
    ADD CONSTRAINT "ledger_entries_sats_positive" CHECK ("sats" IS NULL OR "sats" > 0),
    ADD CONSTRAINT "ledger_entries_price_matches_type"
        CHECK (("type" = 'DEPOSIT') = ("price_cents" IS NULL));

-- quote_snapshots
ALTER TABLE "quote_snapshots"
    ADD CONSTRAINT "quote_snapshots_buy_price_positive" CHECK ("buy_price_cents" > 0),
    ADD CONSTRAINT "quote_snapshots_sell_not_below_buy" CHECK ("sell_price_cents" >= "buy_price_cents"),
    -- múltiplo exato de 10 min
    ADD CONSTRAINT "quote_snapshots_slot_aligned"
        CHECK (extract(epoch FROM "slot_at")::bigint % 600 = 0);
