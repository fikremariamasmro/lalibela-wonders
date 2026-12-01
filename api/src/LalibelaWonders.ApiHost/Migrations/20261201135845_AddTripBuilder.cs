using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LalibelaWonders.ApiHost.Migrations
{
    /// <inheritdoc />
    public partial class AddTripBuilder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "budget",
                schema: "bookings",
                table: "bookings",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "comfort",
                schema: "bookings",
                table: "bookings",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "days",
                schema: "bookings",
                table: "bookings",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<List<Guid>>(
                name: "destinations",
                schema: "bookings",
                table: "bookings",
                type: "uuid[]",
                nullable: false,
                defaultValueSql: "'{}'"); // existing bookings had no trip builder choices
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "budget",
                schema: "bookings",
                table: "bookings");

            migrationBuilder.DropColumn(
                name: "comfort",
                schema: "bookings",
                table: "bookings");

            migrationBuilder.DropColumn(
                name: "days",
                schema: "bookings",
                table: "bookings");

            migrationBuilder.DropColumn(
                name: "destinations",
                schema: "bookings",
                table: "bookings");
        }
    }
}
