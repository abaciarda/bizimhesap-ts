# BizimHesap TypeScript Client

BizimHesap B2B API için bağımsız bir **unofficial TypeScript Client**. Node.js ortamında depo, ürün ve stok sorgularını, satış faturası taslağı oluşturma ve iptal işlemlerini destekler.

[Resmî BizimHesap API dokümantasyonu](https://apidocs.bizimhesap.com/)

## Kurulum

Kurulum için Node.js 26 ve npm gereklidir. PowerShell’de proje kök dizininden aşağıdaki komutlar çalıştırılır.

```powershell
npm ci
Copy-Item .env.example .env
```

Mevcut bir `.env` dosyası varsa kopyalama adımı atlanır. BizimHesap panelinde **Profil → Hesabım → API Key** alanından alınan değer, `.env` dosyasındaki `BIZIMHESAP_API_KEY` değişkenine atanır.

```dotenv
BIZIMHESAP_API_KEY=
```

Deneme hesabında aynı API key, `GET` çağrılarında `token` header’ında ve fatura işlemlerinde request body içindeki `firmId` alanında kullanılmıştır. `.env` dosyası Git takibi dışındadır.

## Depo listesinin alınması

Aşağıdaki komutlar projeyi derler ve depo sorgusu örneğini çalıştırır. Başarılı sorgunun çıktısı depo kimliklerini ve adlarını içerir.

```powershell
npm run build
node --env-file=.env dist/src/list-warehouses.js
```

## Client kullanım örneği

Aşağıdaki örnek, ilk deponun stok listesindeki en fazla beş kaydı görüntüler. Örnek kod `src/ornek.ts` dosyasına eklenir.

```typescript
import { BizimHesapClient } from "./client.js";

const client = new BizimHesapClient({
  apiKey: process.env.BIZIMHESAP_API_KEY,
});

const [warehouse] = await client.listWarehouses();

if (warehouse) {
  const inventory = await client.getInventory(warehouse.id);
  console.table(inventory.slice(0, 5));
}
```

Örnek eklendikten sonra `npm run build` ve `node --env-file=.env dist/src/ornek.js` komutları çalıştırılır.

## Client metotları

| Metot | İşlem |
| --- | --- |
| `listWarehouses()` | Depo kimliklerini ve adlarını getirir. |
| `listProducts()` | Ürün kodu, adı ve satış fiyatı gibi katalog alanlarını getirir. |
| `getInventory(warehouseId)` | Seçilen deponun stoklarını getirir. `qty` alanını metin olarak döndürür. |
| `addInvoice(invoice)` | Satış faturası taslağı oluşturur. Sonuçta taslak kimliği `guid` ve varsa belge bağlantısı bulunur. |
| `cancelInvoice(guid)` | Verilen kimlikle taslağı iptal eder. |

## Fatura taslakları

İstek alanları [`src/invoice.ts`](src/invoice.ts) dosyasında tanımlanır. Fatura satırındaki `productId` alanı BizimHesap ürün kodunu alır. Satır ve belge tutarları, çağıran uygulama tarafından hesaplanarak isteğe eklenir.

Deneme hesabında aynı `invoiceNo` ile yeniden gönderilen istek, mevcut taslağı güncellemiş ve yeni bir `guid` döndürmüştür. İptal isteğinde son dönen taslak kimliği kullanılır. Oluşturma ve iptal işlemlerinin ilk doğrulaması için deneme hesabı kullanılmalıdır.

## Geliştirme ve test

```powershell
npm run lint
npm run typecheck
npm test
```

Otomatik testlerde sahte API yanıtları kullanılır. Depo sorgusu ayrıca gerçek bir BizimHesap hesabında doğrulanmıştır.
