using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LalibelaWonders.ApiHost.Migrations
{
    /// <inheritdoc />
    public partial class AddMediaScope : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_assets_content_hash",
                schema: "media",
                table: "assets");

            migrationBuilder.AddColumn<string>(
                name: "scope",
                schema: "media",
                table: "assets",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "travel");

            // Existing images: product photos belong to the Shop, the rest (destinations, festivals, tours, the v1
            // site) to Tours & Travel. News & Stories has none yet.
            migrationBuilder.Sql("UPDATE media.assets SET scope = 'shop' WHERE 'product' = ANY(tags) OR 'products' = ANY(tags);");

            migrationBuilder.CreateIndex(
                name: "ix_assets_scope_content_hash",
                schema: "media",
                table: "assets",
                columns: new[] { "scope", "content_hash" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_assets_scope_content_hash",
                schema: "media",
                table: "assets");

            migrationBuilder.DropColumn(
                name: "scope",
                schema: "media",
                table: "assets");

            migrationBuilder.CreateIndex(
                name: "ix_assets_content_hash",
                schema: "media",
                table: "assets",
                column: "content_hash",
                unique: true);
        }
    }
}
