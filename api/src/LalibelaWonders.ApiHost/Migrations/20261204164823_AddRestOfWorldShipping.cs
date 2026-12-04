using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LalibelaWonders.ApiHost.Migrations
{
    /// <inheritdoc />
    public partial class AddRestOfWorldShipping : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Every country can order (docs/modules/shop/workflows.md): a starting rest-of-the-world zone, only where
            // there is none. The prices are a starting point for staff to set in Shop → Shipping.
            migrationBuilder.Sql("""
                DO $$
                DECLARE zone uuid := gen_random_uuid();
                BEGIN
                  IF NOT EXISTS (SELECT 1 FROM shop.shipping_zones WHERE '*' = ANY (countries)) THEN
                    INSERT INTO shop.shipping_zones (id, name, countries, active, sort_order)
                    VALUES (zone, 'Rest of the world', ARRAY['*'], true, 99);
                    INSERT INTO shop.shipping_rates (id, zone_id, method, max_weight_grams, price_cents, days_min, days_max) VALUES
                      (gen_random_uuid(), zone, 'standard', 1000, 4500, 14, 30),
                      (gen_random_uuid(), zone, 'standard', 2000, 6000, 14, 30),
                      (gen_random_uuid(), zone, 'standard', 5000, 9500, 14, 30),
                      (gen_random_uuid(), zone, 'standard', 10000, 15000, 14, 30),
                      (gen_random_uuid(), zone, 'express', 2000, 11000, 5, 10),
                      (gen_random_uuid(), zone, 'express', 5000, 17000, 5, 10),
                      (gen_random_uuid(), zone, 'express', 10000, 26000, 5, 10);
                  END IF;
                END $$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // The zone may have been edited by staff since; it stays.
        }
    }
}
