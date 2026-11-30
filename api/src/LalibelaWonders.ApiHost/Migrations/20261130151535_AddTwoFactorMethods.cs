using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LalibelaWonders.ApiHost.Migrations
{
    /// <inheritdoc />
    public partial class AddTwoFactorMethods : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "email_code_expires_at_utc",
                schema: "identity",
                table: "users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "email_code_hash",
                schema: "identity",
                table: "users",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "two_factor_method",
                schema: "identity",
                table: "users",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            // Everyone who had two-factor before had the authenticator: it was the only method.
            migrationBuilder.Sql("UPDATE identity.users SET two_factor_method = 'authenticator' WHERE two_factor_secret IS NOT NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "email_code_expires_at_utc",
                schema: "identity",
                table: "users");

            migrationBuilder.DropColumn(
                name: "email_code_hash",
                schema: "identity",
                table: "users");

            migrationBuilder.DropColumn(
                name: "two_factor_method",
                schema: "identity",
                table: "users");
        }
    }
}
