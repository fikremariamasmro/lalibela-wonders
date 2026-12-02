using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LalibelaWonders.ApiHost.Migrations
{
    /// <inheritdoc />
    public partial class AddReviews : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "review_token_expires_at_utc",
                schema: "bookings",
                table: "bookings",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "review_token_hash",
                schema: "bookings",
                table: "bookings",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "reviews",
                schema: "bookings",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    booking_id = table.Column<Guid>(type: "uuid", nullable: true),
                    tour_id = table.Column<Guid>(type: "uuid", nullable: true),
                    tour_title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    display_name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    country = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: true),
                    locale = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false),
                    rating = table.Column<int>(type: "integer", nullable: false),
                    title = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    text = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    source_note = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    created_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    published_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    moderated_by = table.Column<Guid>(type: "uuid", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reviews", x => x.id);
                    table.CheckConstraint("ck_reviews_rating", "rating BETWEEN 1 AND 5");
                });

            migrationBuilder.CreateIndex(
                name: "ix_bookings_review_token_hash",
                schema: "bookings",
                table: "bookings",
                column: "review_token_hash",
                unique: true,
                filter: "review_token_hash IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_reviews_booking_id",
                schema: "bookings",
                table: "reviews",
                column: "booking_id",
                unique: true,
                filter: "booking_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_reviews_status_published_at_utc",
                schema: "bookings",
                table: "reviews",
                columns: new[] { "status", "published_at_utc" });

            migrationBuilder.CreateIndex(
                name: "ix_reviews_tour_id_status",
                schema: "bookings",
                table: "reviews",
                columns: new[] { "tour_id", "status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "reviews",
                schema: "bookings");

            migrationBuilder.DropIndex(
                name: "ix_bookings_review_token_hash",
                schema: "bookings",
                table: "bookings");

            migrationBuilder.DropColumn(
                name: "review_token_expires_at_utc",
                schema: "bookings",
                table: "bookings");

            migrationBuilder.DropColumn(
                name: "review_token_hash",
                schema: "bookings",
                table: "bookings");
        }
    }
}
