-- CreateEnum
CREATE TYPE "Species" AS ENUM ('GOAT', 'LAMB', 'COUNTRY_CHICKEN', 'BROILER', 'EGG');

-- CreateEnum
CREATE TYPE "PricingBasis" AS ENUM ('GROSS', 'NET', 'COUNT');

-- CreateEnum
CREATE TYPE "CutGroup" AS ENUM ('CULINARY_STYLE', 'FAT_TRIM', 'BONE_RATIO');

-- CreateEnum
CREATE TYPE "AntibioticResidue" AS ENUM ('NONE_DETECTED');

-- CreateEnum
CREATE TYPE "SlotKind" AS ENUM ('STANDARD_EARLY', 'STANDARD_LATE', 'SUNDAY_FEAST');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('HELD', 'CONVERTED', 'RELEASED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'IN_BUTCHERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('UPI', 'CARD', 'NETBANKING', 'COD');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('OTP', 'ORDER_CONFIRMED', 'IN_BUTCHERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'WEIGHT_ADJUSTMENT', 'PINCODE_WAITLIST');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('SMS', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'LOGGED', 'FAILED');

-- CreateTable
CREATE TABLE "Hub" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "addressLine" TEXT NOT NULL,
    "standardCapacity" INTEGER NOT NULL DEFAULT 40,
    "sundayCapacity" INTEGER NOT NULL DEFAULT 90,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Hub_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PincodeArea" (
    "id" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "areaName" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "transitMinutes" INTEGER NOT NULL,
    "isServiceable" BOOLEAN NOT NULL DEFAULT true,
    "codEnabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "PincodeArea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Farm" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "village" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'Tamil Nadu',
    "establishedYear" INTEGER,
    "practices" TEXT[],
    "story" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Farm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Batch" (
    "id" TEXT NOT NULL,
    "batchCode" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "farmId" TEXT NOT NULL,
    "livestockAgeDays" INTEGER NOT NULL,
    "feedNotes" TEXT[],
    "harvestedAt" TIMESTAMP(3) NOT NULL,
    "dressedAt" TIMESTAMP(3) NOT NULL,
    "coldChainMinC" INTEGER NOT NULL DEFAULT 20,
    "coldChainMaxC" INTEGER NOT NULL DEFAULT 40,
    "currentTempC" INTEGER,
    "tempRecordedAt" TIMESTAMP(3),
    "labCertNumber" TEXT NOT NULL,
    "antibioticResidue" "AntibioticResidue" NOT NULL DEFAULT 'NONE_DETECTED',
    "certifiedAt" TIMESTAMP(3) NOT NULL,
    "sellableUntil" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameTa" TEXT NOT NULL,
    "species" "Species" NOT NULL,
    "pricingBasis" "PricingBasis" NOT NULL,
    "pricePerKgPaise" INTEGER,
    "pricePerUnitPaise" INTEGER,
    "unitLabel" TEXT,
    "minGrossG" INTEGER,
    "maxGrossG" INTEGER,
    "stepG" INTEGER,
    "minUnits" INTEGER,
    "maxUnits" INTEGER,
    "shortDescription" TEXT NOT NULL,
    "story" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CutOption" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "group" "CutGroup" NOT NULL,
    "labelEn" TEXT NOT NULL,
    "labelTa" TEXT NOT NULL,
    "notes" TEXT,
    "yieldFactorBps" INTEGER NOT NULL,
    "addOnPerKgPaise" INTEGER NOT NULL DEFAULT 0,
    "compatibleSpecies" "Species"[],
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CutOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductCutOption" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productPricingBasis" "PricingBasis" NOT NULL,
    "cutOptionId" TEXT NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "unavailableReason" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductCutOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliverySlot" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "kind" "SlotKind" NOT NULL,
    "serviceDate" DATE NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "cutoffAt" TIMESTAMP(3) NOT NULL,
    "opensAt" TIMESTAMP(3) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "reservedCount" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliverySlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlotReservation" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'HELD',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "orderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SlotReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "customerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "landmark" TEXT,
    "pincode" TEXT NOT NULL,
    "areaName" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "subtotalPaise" INTEGER NOT NULL,
    "deliveryFeePaise" INTEGER NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "weightAdjustmentPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "paymentRef" TEXT,
    "paidAt" TIMESTAMP(3),
    "phoneVerifiedAt" TIMESTAMP(3),
    "notes" TEXT,
    "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "productSlug" TEXT NOT NULL,
    "productNameEn" TEXT NOT NULL,
    "productNameTa" TEXT NOT NULL,
    "species" "Species" NOT NULL,
    "pricingBasis" "PricingBasis" NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "chosenG" INTEGER,
    "quantityUnits" INTEGER,
    "cutSelections" JSONB NOT NULL DEFAULT '[]',
    "composedYieldBps" INTEGER,
    "estimatedNetG" INTEGER,
    "actualNetG" INTEGER,
    "basePaise" INTEGER NOT NULL,
    "addOnPaise" INTEGER NOT NULL DEFAULT 0,
    "linePaise" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationEvent" (
    "id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'SMS',
    "orderId" TEXT,
    "phone" TEXT NOT NULL,
    "pincode" TEXT,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "loggedAt" TIMESTAMP(3),

    CONSTRAINT "NotificationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Hub_code_key" ON "Hub"("code");

-- CreateIndex
CREATE UNIQUE INDEX "PincodeArea_pincode_key" ON "PincodeArea"("pincode");

-- CreateIndex
CREATE INDEX "PincodeArea_hubId_idx" ON "PincodeArea"("hubId");

-- CreateIndex
CREATE UNIQUE INDEX "Farm_code_key" ON "Farm"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Batch_batchCode_key" ON "Batch"("batchCode");

-- CreateIndex
CREATE INDEX "Batch_productId_sellableUntil_idx" ON "Batch"("productId", "sellableUntil");

-- CreateIndex
CREATE INDEX "Batch_farmId_idx" ON "Batch"("farmId");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_species_isActive_idx" ON "Product"("species", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Product_id_pricingBasis_key" ON "Product"("id", "pricingBasis");

-- CreateIndex
CREATE UNIQUE INDEX "CutOption_code_key" ON "CutOption"("code");

-- CreateIndex
CREATE INDEX "CutOption_group_sortOrder_idx" ON "CutOption"("group", "sortOrder");

-- CreateIndex
CREATE INDEX "ProductCutOption_cutOptionId_idx" ON "ProductCutOption"("cutOptionId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductCutOption_productId_cutOptionId_key" ON "ProductCutOption"("productId", "cutOptionId");

-- CreateIndex
CREATE INDEX "DeliverySlot_hubId_startsAt_idx" ON "DeliverySlot"("hubId", "startsAt");

-- CreateIndex
CREATE INDEX "DeliverySlot_startsAt_idx" ON "DeliverySlot"("startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "DeliverySlot_hubId_serviceDate_kind_key" ON "DeliverySlot"("hubId", "serviceDate", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "SlotReservation_token_key" ON "SlotReservation"("token");

-- CreateIndex
CREATE UNIQUE INDEX "SlotReservation_orderId_key" ON "SlotReservation"("orderId");

-- CreateIndex
CREATE INDEX "SlotReservation_slotId_status_idx" ON "SlotReservation"("slotId", "status");

-- CreateIndex
CREATE INDEX "SlotReservation_expiresAt_status_idx" ON "SlotReservation"("expiresAt", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE INDEX "Order_phone_idx" ON "Order"("phone");

-- CreateIndex
CREATE INDEX "Order_status_placedAt_idx" ON "Order"("status", "placedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_slotId_id_key" ON "Order"("slotId", "id");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "NotificationEvent_orderId_idx" ON "NotificationEvent"("orderId");

-- CreateIndex
CREATE INDEX "NotificationEvent_type_status_idx" ON "NotificationEvent"("type", "status");

-- AddForeignKey
ALTER TABLE "PincodeArea" ADD CONSTRAINT "PincodeArea_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_farmId_fkey" FOREIGN KEY ("farmId") REFERENCES "Farm"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCutOption" ADD CONSTRAINT "ProductCutOption_productId_productPricingBasis_fkey" FOREIGN KEY ("productId", "productPricingBasis") REFERENCES "Product"("id", "pricingBasis") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCutOption" ADD CONSTRAINT "ProductCutOption_cutOptionId_fkey" FOREIGN KEY ("cutOptionId") REFERENCES "CutOption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliverySlot" ADD CONSTRAINT "DeliverySlot_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotReservation" ADD CONSTRAINT "SlotReservation_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "DeliverySlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotReservation" ADD CONSTRAINT "SlotReservation_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "DeliverySlot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationEvent" ADD CONSTRAINT "NotificationEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- Hand-added integrity constraints.
--
-- These are not decoration. CLAUDE.md puts three invariants in the database
-- rather than in application code, because application code is where they get
-- forgotten: slot capacity (§3.4), the money identity (§3.1), and the rule that
-- COUNT products cannot carry cut options (§3.2).
-- Prisma does not model CHECK constraints, so they live here and are re-applied
-- by any future `migrate reset`.
-- ============================================================================

-- §3.4 Capacity is a physical constraint. The reservation path uses a conditional
-- UPDATE ... WHERE "reservedCount" < capacity; this constraint is the backstop that
-- catches any future code path that forgets to.
ALTER TABLE "DeliverySlot"
  ADD CONSTRAINT "slot_capacity_range"
  CHECK ("reservedCount" >= 0 AND "reservedCount" <= "capacity");

ALTER TABLE "DeliverySlot"
  ADD CONSTRAINT "slot_capacity_positive" CHECK ("capacity" > 0);

-- A slot's cutoff must precede its window, and booking must open before it closes.
ALTER TABLE "DeliverySlot"
  ADD CONSTRAINT "slot_time_order"
  CHECK ("opensAt" <= "cutoffAt" AND "cutoffAt" < "startsAt" AND "startsAt" < "endsAt");

-- §3.2 Pricing-basis coherence: a weight product is priced per kg and has a weight
-- range; a COUNT product is priced per unit and has neither.
ALTER TABLE "Product"
  ADD CONSTRAINT "product_pricing_basis_coherent"
  CHECK (
    CASE "pricingBasis"
      WHEN 'COUNT' THEN
        "pricePerUnitPaise" IS NOT NULL AND "pricePerUnitPaise" > 0
        AND "pricePerKgPaise" IS NULL
        AND "minGrossG" IS NULL AND "maxGrossG" IS NULL AND "stepG" IS NULL
        AND "minUnits" IS NOT NULL AND "maxUnits" IS NOT NULL
        AND "minUnits" > 0 AND "minUnits" <= "maxUnits"
      ELSE
        "pricePerKgPaise" IS NOT NULL AND "pricePerKgPaise" > 0
        AND "pricePerUnitPaise" IS NULL
        AND "minGrossG" IS NOT NULL AND "maxGrossG" IS NOT NULL AND "stepG" IS NOT NULL
        AND "minGrossG" > 0 AND "minGrossG" <= "maxGrossG" AND "stepG" > 0
        AND "minUnits" IS NULL AND "maxUnits" IS NULL
    END
  );

-- §3.2 "Eggs have no cut options; the schema must make that impossible to select,
-- not merely hidden in the UI." Paired with the composite FK to
-- Product(id, pricingBasis), this makes a cut option on a COUNT product
-- unrepresentable — the row cannot be inserted at all.
ALTER TABLE "ProductCutOption"
  ADD CONSTRAINT "cut_options_never_on_count_products"
  CHECK ("productPricingBasis" <> 'COUNT');

-- §3.3 Yields are basis points of a whole; add-ons never reduce a price.
ALTER TABLE "CutOption"
  ADD CONSTRAINT "cut_option_yield_range"
  CHECK ("yieldFactorBps" > 0 AND "yieldFactorBps" <= 10000);

ALTER TABLE "CutOption"
  ADD CONSTRAINT "cut_option_addon_non_negative" CHECK ("addOnPerKgPaise" >= 0);

-- §3.1 The money identity. weightAdjustmentPaise is deliberately unsigned-unconstrained
-- pending OQ-2 (can an overage be charged, or is the adjustment refund-only?).
ALTER TABLE "Order"
  ADD CONSTRAINT "order_total_identity"
  CHECK ("totalPaise" = "subtotalPaise" + "deliveryFeePaise" + "taxPaise" + "weightAdjustmentPaise");

ALTER TABLE "Order"
  ADD CONSTRAINT "order_money_non_negative"
  CHECK ("subtotalPaise" >= 0 AND "deliveryFeePaise" >= 0 AND "taxPaise" >= 0 AND "totalPaise" >= 0);

-- §4 "COD requires phoneVerifiedAt."
ALTER TABLE "Order"
  ADD CONSTRAINT "cod_requires_verified_phone"
  CHECK ("paymentMethod" <> 'COD' OR "phoneVerifiedAt" IS NOT NULL);

-- Indian mobile numbers, stored canonically as +91 followed by ten digits.
ALTER TABLE "Order"
  ADD CONSTRAINT "order_phone_format" CHECK ("phone" ~ '^\+91[0-9]{10}$');

ALTER TABLE "Order"
  ADD CONSTRAINT "order_pincode_format" CHECK ("pincode" ~ '^[1-9][0-9]{5}$');

ALTER TABLE "PincodeArea"
  ADD CONSTRAINT "pincode_area_format" CHECK ("pincode" ~ '^[1-9][0-9]{5}$');

-- §3.1 Line identity, and the weight fields must match the basis they were sold on.
ALTER TABLE "OrderItem"
  ADD CONSTRAINT "order_item_line_identity"
  CHECK ("linePaise" = "basePaise" + "addOnPaise");

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "order_item_quantity_coherent"
  CHECK (
    CASE "pricingBasis"
      WHEN 'COUNT' THEN
        "quantityUnits" IS NOT NULL AND "quantityUnits" > 0
        AND "chosenG" IS NULL AND "estimatedNetG" IS NULL AND "composedYieldBps" IS NULL
      ELSE
        "chosenG" IS NOT NULL AND "chosenG" > 0
        AND "estimatedNetG" IS NOT NULL AND "estimatedNetG" > 0
        AND "composedYieldBps" IS NOT NULL
        AND "composedYieldBps" > 0 AND "composedYieldBps" <= 10000
        AND "quantityUnits" IS NULL
    END
  );

-- §3.2 Cold-chain band and the provenance timeline must be internally consistent.
ALTER TABLE "Batch"
  ADD CONSTRAINT "batch_cold_chain_band" CHECK ("coldChainMinC" <= "coldChainMaxC");

ALTER TABLE "Batch"
  ADD CONSTRAINT "batch_timeline"
  CHECK ("harvestedAt" <= "dressedAt" AND "dressedAt" < "sellableUntil");

ALTER TABLE "Batch"
  ADD CONSTRAINT "batch_age_positive" CHECK ("livestockAgeDays" > 0);

-- A recorded temperature must carry the time it was recorded, and vice versa.
ALTER TABLE "Batch"
  ADD CONSTRAINT "batch_temp_reading_paired"
  CHECK (("currentTempC" IS NULL) = ("tempRecordedAt" IS NULL));
