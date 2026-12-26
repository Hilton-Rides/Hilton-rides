# Fix TypeScript type errors systematically

# Fix Profile .single() calls
$files = @(
    'lib/actions/bookings.ts',
    'lib/actions/customers.ts',
    'lib/actions/drivers.ts',
    'lib/actions/support.ts',
    'lib/actions/vehicles.ts',
    'lib/actions/auth.ts'
)

foreach ($file in $files) {
    if (Test-Path $file) {
        $content = Get-Content $file -Raw
        # Fix Profile queries
        $content = $content -replace '\.select\("role"\)\s+\.eq\("id", user\.id\)\s+\.single\(\);', '.select("role")`n