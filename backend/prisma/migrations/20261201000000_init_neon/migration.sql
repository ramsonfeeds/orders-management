-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "attendance_employees" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "join_date" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_marks" (
    "attendance_date" TIMESTAMP(3) NOT NULL,
    "employee_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_marks_pkey" PRIMARY KEY ("attendance_date","employee_id")
);

-- CreateTable
CREATE TABLE "bag_categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER DEFAULT 0,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bag_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bag_category_items" (
    "category_id" INTEGER NOT NULL,
    "bag_stock_id" INTEGER NOT NULL,

    CONSTRAINT "bag_category_items_pkey" PRIMARY KEY ("category_id","bag_stock_id")
);

-- CreateTable
CREATE TABLE "bag_stock" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "product_id" INTEGER,
    "quantity" INTEGER DEFAULT 0,
    "min_threshold" INTEGER DEFAULT 100,
    "max_threshold" INTEGER DEFAULT 200,
    "status" TEXT DEFAULT 'Available',
    "color_code" TEXT,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bag_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "party_id" INTEGER,
    "order_number" TEXT,
    "order_date" TIMESTAMP(3) DEFAULT CURRENT_DATE,
    "order_items" TEXT,
    "status" TEXT DEFAULT 'New',
    "source" TEXT DEFAULT 'Manual',
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parties" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "keywords" TEXT,
    "area" TEXT,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_history" (
    "id" SERIAL NOT NULL,
    "factory" TEXT NOT NULL,
    "product_id" INTEGER,
    "produced_quantity" INTEGER DEFAULT 0,
    "delivered_quantity" INTEGER DEFAULT 0,
    "order_id" INTEGER,
    "bags_consumed" INTEGER DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT DEFAULT 'system',

    CONSTRAINT "production_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "keywords" TEXT,
    "weight_per_bag_kg" DOUBLE PRECISION DEFAULT 50,
    "bag_type_id" INTEGER,
    "is_active" INTEGER DEFAULT 1,
    "sort_order" INTEGER DEFAULT 0,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "price_per_unit" DOUBLE PRECISION DEFAULT 0,
    "name_tamil" TEXT,
    "name_english" TEXT,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_material_inward" (
    "id" SERIAL NOT NULL,
    "raw_material_id" INTEGER,
    "factory" TEXT NOT NULL DEFAULT 'R',
    "name" TEXT NOT NULL,
    "bags" INTEGER DEFAULT 0,
    "supplier" TEXT,
    "purchase_rate" DOUBLE PRECISION DEFAULT 0,
    "qualities" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "raw_material_inward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_material_stock" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER DEFAULT 0,
    "unit" TEXT DEFAULT 'kg',
    "min_threshold" INTEGER DEFAULT 0,
    "supplier" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "factory" TEXT NOT NULL DEFAULT 'R',
    "purchase_rate" DOUBLE PRECISION DEFAULT 0,
    "qualities" TEXT,

    CONSTRAINT "raw_material_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER,
    "factory" TEXT NOT NULL,
    "quantity" INTEGER DEFAULT 0,
    "last_production_date" TIMESTAMP(3),
    "last_delivery_date" TIMESTAMP(3),
    "sort_order" INTEGER DEFAULT 0,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_adjustments" (
    "id" SERIAL NOT NULL,
    "stock_type" TEXT,
    "item_id" INTEGER,
    "previous_quantity" INTEGER,
    "new_quantity" INTEGER,
    "reason" TEXT,
    "adjusted_by" TEXT DEFAULT 'system',
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "role" TEXT NOT NULL DEFAULT 'user',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "approved_at" TIMESTAMP(3),
    "approved_by" INTEGER,
    "rejected_at" TIMESTAMP(3),
    "rejected_by" INTEGER,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wage_entries" (
    "wage_date" TEXT NOT NULL,
    "forms" TEXT NOT NULL,
    "amounts" TEXT NOT NULL,
    "finals" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wage_entries_pkey" PRIMARY KEY ("wage_date")
);

-- CreateIndex
CREATE INDEX "idx_attendance_employees_dates" ON "attendance_employees"("join_date", "deleted_at");

-- CreateIndex
CREATE INDEX "idx_attendance_marks_date" ON "attendance_marks"("attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX "sqlite_autoindex_bag_stock_1" ON "bag_stock"("product_id");

-- CreateIndex
CREATE INDEX "idx_bag_stock_product" ON "bag_stock"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "idx_orders_order_number" ON "orders"("order_number");

-- CreateIndex
CREATE INDEX "idx_orders_date" ON "orders"("order_date");

-- CreateIndex
CREATE INDEX "idx_orders_party" ON "orders"("party_id");

-- CreateIndex
CREATE INDEX "idx_orders_status" ON "orders"("status");

-- CreateIndex
CREATE INDEX "idx_ph_factory" ON "production_history"("factory");

-- CreateIndex
CREATE INDEX "idx_ph_date" ON "production_history"("created_at");

-- CreateIndex
CREATE INDEX "idx_production_history_factory" ON "production_history"("factory");

-- CreateIndex
CREATE INDEX "idx_production_history_date" ON "production_history"("created_at");

-- CreateIndex
CREATE INDEX "idx_products_name_english" ON "products"("name_english");

-- CreateIndex
CREATE INDEX "idx_products_name_tamil" ON "products"("name_tamil");

-- CreateIndex
CREATE INDEX "idx_rm_inward_factory_date" ON "raw_material_inward"("factory", "created_at");

-- CreateIndex
CREATE INDEX "idx_rm_factory_name" ON "raw_material_stock"("factory", "name");

-- CreateIndex
CREATE INDEX "idx_stock_factory" ON "stock"("factory", "product_id");

-- CreateIndex
CREATE INDEX "idx_stock_product" ON "stock"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "sqlite_autoindex_stock_1" ON "stock"("product_id", "factory");

-- CreateIndex
CREATE UNIQUE INDEX "sqlite_autoindex_users_1" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_status_role" ON "users"("status", "role");

-- AddForeignKey
ALTER TABLE "attendance_marks" ADD CONSTRAINT "attendance_marks_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "attendance_employees"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "bag_category_items" ADD CONSTRAINT "bag_category_items_bag_stock_id_fkey" FOREIGN KEY ("bag_stock_id") REFERENCES "bag_stock"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "bag_category_items" ADD CONSTRAINT "bag_category_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "bag_categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "bag_stock" ADD CONSTRAINT "bag_stock_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "production_history" ADD CONSTRAINT "production_history_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "production_history" ADD CONSTRAINT "production_history_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_bag_type_id_fkey" FOREIGN KEY ("bag_type_id") REFERENCES "bag_stock"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raw_material_inward" ADD CONSTRAINT "raw_material_inward_raw_material_id_fkey" FOREIGN KEY ("raw_material_id") REFERENCES "raw_material_stock"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "stock" ADD CONSTRAINT "stock_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Preserve SQLite domain checks in PostgreSQL.
ALTER TABLE "stock" ADD CONSTRAINT "stock_factory_check" CHECK (factory IN ('R', 'S'));
ALTER TABLE "production_history" ADD CONSTRAINT "production_history_factory_check" CHECK (factory IN ('R', 'S'));
ALTER TABLE "raw_material_stock" ADD CONSTRAINT "raw_material_stock_factory_check" CHECK (factory IN ('R', 'S'));
ALTER TABLE "raw_material_inward" ADD CONSTRAINT "raw_material_inward_factory_check" CHECK (factory IN ('R', 'S'));
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_type_check" CHECK (stock_type IN ('factory', 'bag', 'raw_material'));
ALTER TABLE "attendance_marks" ADD CONSTRAINT "attendance_marks_status_check" CHECK (status IN ('P', 'A', 'L'));
