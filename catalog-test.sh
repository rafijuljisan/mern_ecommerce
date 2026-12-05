#!/usr/bin/env bash
API=http://localhost:5000/api
pick() { grep -o "\"$1\":\"[^\"]*\"" | head -1 | cut -d'"' -f4; }

echo "1) Login"
TOKEN=$(curl -s -X POST $API/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password"}' | pick accessToken)
[ -n "$TOKEN" ] || { echo "Login failed"; exit 1; }

echo "2) Category (reusing the first one)"
CAT=$(curl -s $API/categories | pick id)
if [ -z "$CAT" ]; then
  CAT=$(curl -s -X POST $API/admin/categories -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" -d '{"name":"Shutki","showOnMenu":true}' | pick id)
fi
echo "   category id: $CAT"

echo "3) Upload a test image"
echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' | base64 -d > /tmp/test.png
UPLOAD=$(curl -s -X POST $API/admin/uploads -H "Authorization: Bearer $TOKEN" \
  -F folder=products -F "files=@/tmp/test.png")
echo "   $UPLOAD"
FILE=$(echo "$UPLOAD" | pick file)
[ -n "$FILE" ] || { echo "Upload failed"; exit 1; }

echo "4) Create product"
SKU="LS-$(date +%s)"
curl -s -X POST $API/admin/products -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d "{
  \"name\": \"Loitta Shutki\",
  \"categoryId\": \"$CAT\",
  \"basePrice\": 500,
  \"discountPrice\": 450,
  \"stockQuantity\": 20,
  \"images\": [{\"file\": \"$FILE\", \"isPrimary\": true}],
  \"variants\": [{\"sku\": \"$SKU\", \"attributeName\": \"Weight\", \"attributeValue\": \"250g\", \"stockQuantity\": 10}]
}" | python3 -m json.tool | head -40

echo "5) Storefront list (no login)"
curl -s "$API/products" | python3 -m json.tool
