using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LalibelaWonders.ApiHost.Migrations
{
    /// <inheritdoc />
    public partial class AddCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "catalog");

            migrationBuilder.CreateTable(
                name: "destinations",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    region = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    latitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: true),
                    longitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: true),
                    best_months = table.Column<List<short>>(type: "smallint[]", nullable: false),
                    cover_image_id = table.Column<Guid>(type: "uuid", nullable: true),
                    gallery_image_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: false),
                    featured = table.Column<bool>(type: "boolean", nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    translations = table.Column<string>(type: "jsonb", nullable: false),
                    published_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_destinations", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "festivals",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    rule = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ethiopian_month = table.Column<int>(type: "integer", nullable: true),
                    ethiopian_day = table.Column<int>(type: "integer", nullable: true),
                    easter_offset_days = table.Column<int>(type: "integer", nullable: true),
                    start_offset_days = table.Column<int>(type: "integer", nullable: false),
                    length_days = table.Column<int>(type: "integer", nullable: false),
                    destination_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: false),
                    cover_image_id = table.Column<Guid>(type: "uuid", nullable: true),
                    gallery_image_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    translations = table.Column<string>(type: "jsonb", nullable: false),
                    published_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_festivals", x => x.id);
                    table.CheckConstraint("ck_festivals_length", "length_days BETWEEN 1 AND 14");
                    table.CheckConstraint("ck_festivals_rule", "(rule = 'ethiopian' AND ethiopian_month BETWEEN 1 AND 13 AND ethiopian_day BETWEEN 1 AND 30) OR (rule = 'easter' AND easter_offset_days IS NOT NULL)");
                });

            migrationBuilder.CreateTable(
                name: "slugs",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    entity_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    entity_id = table.Column<Guid>(type: "uuid", nullable: false),
                    locale = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false),
                    slug = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    is_current = table.Column<bool>(type: "boolean", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_slugs", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "attractions",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    destination_id = table.Column<Guid>(type: "uuid", nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    latitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: true),
                    longitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: true),
                    unesco = table.Column<bool>(type: "boolean", nullable: false),
                    image_id = table.Column<Guid>(type: "uuid", nullable: true),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    translations = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_attractions", x => x.id);
                    table.ForeignKey(
                        name: "fk_attractions_destination_destination_id",
                        column: x => x.destination_id,
                        principalSchema: "catalog",
                        principalTable: "destinations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tours",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    mode = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    days = table.Column<int>(type: "integer", nullable: false),
                    nights = table.Column<int>(type: "integer", nullable: false),
                    themes = table.Column<List<string>>(type: "text[]", nullable: false),
                    difficulty = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    min_travellers = table.Column<int>(type: "integer", nullable: false),
                    max_travellers = table.Column<int>(type: "integer", nullable: false),
                    start_destination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    end_destination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    price_on_request = table.Column<bool>(type: "boolean", nullable: false),
                    single_supplement_cents = table.Column<int>(type: "integer", nullable: true),
                    deposit_percent = table.Column<int>(type: "integer", nullable: true),
                    cover_image_id = table.Column<Guid>(type: "uuid", nullable: true),
                    gallery_image_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: false),
                    featured = table.Column<bool>(type: "boolean", nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    translations = table.Column<string>(type: "jsonb", nullable: false),
                    published_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tours", x => x.id);
                    table.CheckConstraint("ck_tours_days", "days BETWEEN 1 AND 30 AND nights BETWEEN 0 AND 30");
                    table.CheckConstraint("ck_tours_deposit", "deposit_percent IS NULL OR deposit_percent BETWEEN 10 AND 100");
                    table.CheckConstraint("ck_tours_travellers", "min_travellers >= 1 AND max_travellers <= 60 AND min_travellers <= max_travellers");
                    table.ForeignKey(
                        name: "fk_tours_destinations_end_destination_id",
                        column: x => x.end_destination_id,
                        principalSchema: "catalog",
                        principalTable: "destinations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_tours_destinations_start_destination_id",
                        column: x => x.start_destination_id,
                        principalSchema: "catalog",
                        principalTable: "destinations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "festival_date_overrides",
                schema: "catalog",
                columns: table => new
                {
                    festival_id = table.Column<Guid>(type: "uuid", nullable: false),
                    gregorian_year = table.Column<int>(type: "integer", nullable: false),
                    start_date = table.Column<DateOnly>(type: "date", nullable: false),
                    end_date = table.Column<DateOnly>(type: "date", nullable: false),
                    note = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_festival_date_overrides", x => new { x.festival_id, x.gregorian_year });
                    table.CheckConstraint("ck_festival_date_overrides_range", "end_date >= start_date");
                    table.ForeignKey(
                        name: "fk_festival_date_overrides_festivals_festival_id",
                        column: x => x.festival_id,
                        principalSchema: "catalog",
                        principalTable: "festivals",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "departures",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    tour_id = table.Column<Guid>(type: "uuid", nullable: false),
                    start_date = table.Column<DateOnly>(type: "date", nullable: false),
                    seats = table.Column<int>(type: "integer", nullable: false),
                    seats_held = table.Column<int>(type: "integer", nullable: false),
                    price_cents = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    cancel_reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    festival_id = table.Column<Guid>(type: "uuid", nullable: true),
                    translations = table.Column<string>(type: "jsonb", nullable: false),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_departures", x => x.id);
                    table.CheckConstraint("ck_departures_price", "price_cents > 0");
                    table.CheckConstraint("ck_departures_seats", "seats BETWEEN 1 AND 60 AND seats_held >= 0 AND seats_held <= seats");
                    table.ForeignKey(
                        name: "fk_departures_festival_festival_id",
                        column: x => x.festival_id,
                        principalSchema: "catalog",
                        principalTable: "festivals",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_departures_tour_tour_id",
                        column: x => x.tour_id,
                        principalSchema: "catalog",
                        principalTable: "tours",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "price_tiers",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    tour_id = table.Column<Guid>(type: "uuid", nullable: false),
                    min_travellers = table.Column<int>(type: "integer", nullable: false),
                    max_travellers = table.Column<int>(type: "integer", nullable: true),
                    price_cents = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_price_tiers", x => x.id);
                    table.CheckConstraint("ck_price_tiers_price", "price_cents > 0");
                    table.ForeignKey(
                        name: "fk_price_tiers_tour_tour_id",
                        column: x => x.tour_id,
                        principalSchema: "catalog",
                        principalTable: "tours",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tour_days",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    tour_id = table.Column<Guid>(type: "uuid", nullable: false),
                    day_number = table.Column<int>(type: "integer", nullable: false),
                    overnight_destination_id = table.Column<Guid>(type: "uuid", nullable: true),
                    meals = table.Column<List<string>>(type: "text[]", nullable: false),
                    attraction_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: false),
                    image_id = table.Column<Guid>(type: "uuid", nullable: true),
                    translations = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tour_days", x => x.id);
                    table.ForeignKey(
                        name: "fk_tour_days_destinations_overnight_destination_id",
                        column: x => x.overnight_destination_id,
                        principalSchema: "catalog",
                        principalTable: "destinations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_tour_days_tours_tour_id",
                        column: x => x.tour_id,
                        principalSchema: "catalog",
                        principalTable: "tours",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tour_destinations",
                schema: "catalog",
                columns: table => new
                {
                    tour_id = table.Column<Guid>(type: "uuid", nullable: false),
                    destination_id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tour_destinations", x => new { x.tour_id, x.destination_id });
                    table.ForeignKey(
                        name: "fk_tour_destinations_destinations_destination_id",
                        column: x => x.destination_id,
                        principalSchema: "catalog",
                        principalTable: "destinations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_tour_destinations_tours_tour_id",
                        column: x => x.tour_id,
                        principalSchema: "catalog",
                        principalTable: "tours",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tour_faqs",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    tour_id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    translations = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tour_faqs", x => x.id);
                    table.ForeignKey(
                        name: "fk_tour_faqs_tours_tour_id",
                        column: x => x.tour_id,
                        principalSchema: "catalog",
                        principalTable: "tours",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tour_festivals",
                schema: "catalog",
                columns: table => new
                {
                    tour_id = table.Column<Guid>(type: "uuid", nullable: false),
                    festival_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tour_festivals", x => new { x.tour_id, x.festival_id });
                    table.ForeignKey(
                        name: "fk_tour_festivals_festivals_festival_id",
                        column: x => x.festival_id,
                        principalSchema: "catalog",
                        principalTable: "festivals",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_tour_festivals_tours_tour_id",
                        column: x => x.tour_id,
                        principalSchema: "catalog",
                        principalTable: "tours",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "seat_holds",
                schema: "catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    departure_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reference = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    seats = table.Column<int>(type: "integer", nullable: false),
                    held_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    released_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_seat_holds", x => x.id);
                    table.CheckConstraint("ck_seat_holds_seats", "seats >= 1");
                    table.ForeignKey(
                        name: "fk_seat_holds_departures_departure_id",
                        column: x => x.departure_id,
                        principalSchema: "catalog",
                        principalTable: "departures",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_attractions_destination_id",
                schema: "catalog",
                table: "attractions",
                column: "destination_id");

            migrationBuilder.CreateIndex(
                name: "ix_departures_festival_id",
                schema: "catalog",
                table: "departures",
                column: "festival_id");

            migrationBuilder.CreateIndex(
                name: "ix_departures_start_date",
                schema: "catalog",
                table: "departures",
                column: "start_date",
                filter: "status <> 'cancelled'");

            migrationBuilder.CreateIndex(
                name: "ix_departures_tour_id_start_date",
                schema: "catalog",
                table: "departures",
                columns: new[] { "tour_id", "start_date" });

            migrationBuilder.CreateIndex(
                name: "ix_destinations_status_sort_order",
                schema: "catalog",
                table: "destinations",
                columns: new[] { "status", "sort_order" });

            migrationBuilder.CreateIndex(
                name: "ix_festivals_code",
                schema: "catalog",
                table: "festivals",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_festivals_status_sort_order",
                schema: "catalog",
                table: "festivals",
                columns: new[] { "status", "sort_order" });

            migrationBuilder.CreateIndex(
                name: "ix_price_tiers_tour_id_min_travellers",
                schema: "catalog",
                table: "price_tiers",
                columns: new[] { "tour_id", "min_travellers" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_seat_holds_departure_id_reference",
                schema: "catalog",
                table: "seat_holds",
                columns: new[] { "departure_id", "reference" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_slugs_entity_type_entity_id_locale",
                schema: "catalog",
                table: "slugs",
                columns: new[] { "entity_type", "entity_id", "locale" },
                unique: true,
                filter: "is_current");

            migrationBuilder.CreateIndex(
                name: "ix_slugs_entity_type_locale_slug",
                schema: "catalog",
                table: "slugs",
                columns: new[] { "entity_type", "locale", "slug" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_tour_days_overnight_destination_id",
                schema: "catalog",
                table: "tour_days",
                column: "overnight_destination_id");

            migrationBuilder.CreateIndex(
                name: "ix_tour_days_tour_id_day_number",
                schema: "catalog",
                table: "tour_days",
                columns: new[] { "tour_id", "day_number" });

            migrationBuilder.CreateIndex(
                name: "ix_tour_destinations_destination_id",
                schema: "catalog",
                table: "tour_destinations",
                column: "destination_id");

            migrationBuilder.CreateIndex(
                name: "ix_tour_faqs_tour_id",
                schema: "catalog",
                table: "tour_faqs",
                column: "tour_id");

            migrationBuilder.CreateIndex(
                name: "ix_tour_festivals_festival_id",
                schema: "catalog",
                table: "tour_festivals",
                column: "festival_id");

            migrationBuilder.CreateIndex(
                name: "ix_tours_code",
                schema: "catalog",
                table: "tours",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_tours_end_destination_id",
                schema: "catalog",
                table: "tours",
                column: "end_destination_id");

            migrationBuilder.CreateIndex(
                name: "ix_tours_start_destination_id",
                schema: "catalog",
                table: "tours",
                column: "start_destination_id");

            migrationBuilder.CreateIndex(
                name: "ix_tours_status_sort_order",
                schema: "catalog",
                table: "tours",
                columns: new[] { "status", "sort_order" });

            migrationBuilder.CreateIndex(
                name: "ix_tours_themes",
                schema: "catalog",
                table: "tours",
                column: "themes")
                .Annotation("Npgsql:IndexMethod", "gin");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "attractions",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "festival_date_overrides",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "price_tiers",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "seat_holds",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "slugs",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "tour_days",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "tour_destinations",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "tour_faqs",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "tour_festivals",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "departures",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "festivals",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "tours",
                schema: "catalog");

            migrationBuilder.DropTable(
                name: "destinations",
                schema: "catalog");
        }
    }
}
