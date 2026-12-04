using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LalibelaWonders.ApiHost.Migrations
{
    /// <inheritdoc />
    public partial class ConfirmShippingCost : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "shipping_confirmed_at_utc",
                schema: "shop",
                table: "orders",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "shipping_confirmed_by",
                schema: "shop",
                table: "orders",
                type: "uuid",
                nullable: true);

            // Orders placed before this change were already sent payment instructions with the rate-table price.
            migrationBuilder.Sql("UPDATE shop.orders SET shipping_confirmed_at_utc = created_at_utc;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "shipping_confirmed_at_utc",
                schema: "shop",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "shipping_confirmed_by",
                schema: "shop",
                table: "orders");
        }
    }
}
