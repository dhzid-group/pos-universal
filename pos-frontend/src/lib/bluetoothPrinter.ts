// Bluetooth Printer Utility for POS Receipt Printing
// Uses Web Bluetooth API - requires HTTPS and Chrome/Edge

// Type declarations for Web Bluetooth API
declare global {
  interface Navigator {
    bluetooth?: {
      requestDevice(options: {
        filters?: Array<{ services?: string[] }>;
        optionalServices?: string[];
        acceptAllDevices?: boolean;
      }): Promise<{
        gatt?: {
          connect(): Promise<{
            getPrimaryService(uuid: string): Promise<{
              getCharacteristics(): Promise<Array<{
                writeValue(data: ArrayBuffer): Promise<void>;
              }>>;
            }>;
            getPrimaryServices(): Promise<Array<{
              getCharacteristics(): Promise<Array<{
                writeValue(data: ArrayBuffer): Promise<void>;
              }>>;
            }>>;
            connected: boolean;
            disconnect(): void;
          }>;
          connected: boolean;
          disconnect(): void;
        };
        addEventListener(event: string, handler: () => void): void;
      }>;
    };
  }
}

interface ConnectedDevice {
  device: any;
  server: any;
  service: any;
  characteristic: any;
}

let connectedDevice: ConnectedDevice | null = null;

export const connectPrinter = async (): Promise<ConnectedDevice | null> => {
  try {
    if (!navigator.bluetooth) {
      alert('Web Bluetooth API not supported. Please use Chrome or Edge browser.');
      return null;
    }

    // Use acceptAllDevices: true with optionalServices to allow both paired and new devices
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [
        '000018f0-0000-1000-8000-00805f9b34fb',
        '0000ff00-0000-1000-8000-00805f9b34fb',
        'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
        'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
        '00001101-0000-1000-8000-00805f9b34fb',
        '000018f0-0000-1000-8000-00805f9b34fb',
        '49535343-fe7d-4ae5-8fa9-9fafd205e455',
        '49535343-8841-43f4-a8d4-ecbe34729bb3',
      ],
    });

    // Retry connection up to 3 times
    let server: any = null;
    let lastConnectError: any = null;
    
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`Connection attempt ${attempt}/3...`);
        
        // Disconnect first to ensure clean connection
        if (device.gatt?.connected) {
          device.gatt.disconnect();
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        server = await device.gatt!.connect();
        
        // Small delay to ensure GATT server is fully ready
        await new Promise(resolve => setTimeout(resolve, 500));
        
        if (server.connected) {
          console.log('Connected successfully');
          break;
        }
        
        // If not connected, wait and retry
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (e) {
        lastConnectError = e;
        console.log(`Connection attempt ${attempt} failed:`, e);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    if (!server || !server.connected) {
      throw new Error('Failed to connect to device after 3 attempts. ' + 
        'Please try: 1) Unpair the printer from Windows, 2) Restart the printer, 3) Try again.');
    }

    let service: any = null;
    let characteristic: any = null;

    // Try multiple service UUIDs that are common for Bluetooth printers
    const serviceUUIDs = [
      '000018f0-0000-1000-8000-00805f9b34fb',
      '0000ff00-0000-1000-8000-00805f9b34fb',
      'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
      'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
      '00001101-0000-1000-8000-00805f9b34fb',
      '49535343-fe7d-4ae5-8fa9-9fafd205e455',
      '49535343-8841-43f4-a8d4-ecbe34729bb3',
    ];

    // Try to get services with retry
    for (const serviceUUID of serviceUUIDs) {
      try {
        service = await server.getPrimaryService(serviceUUID);
        const characteristics = await service.getCharacteristics();
        if (characteristics.length > 0) {
          // Find writable characteristic
          for (const char of characteristics) {
            if (char.properties.write || char.properties.writeWithoutResponse) {
              characteristic = char;
              break;
            }
          }
          if (characteristic) {
            console.log(`Found writable characteristic on service ${serviceUUID}`);
            break;
          }
          characteristic = characteristics[0];
          console.log(`Using first characteristic on service ${serviceUUID}`);
          break;
        }
      } catch (e) {
        console.log(`Service ${serviceUUID} not found, trying next...`);
      }
    }

    // If no known service found, try to find any available service
    if (!service) {
      try {
        console.log('Trying to discover available services...');
        const services = await server.getPrimaryServices();
        console.log('Found services:', services.length);
        
        if (services.length > 0) {
          for (const svc of services) {
            try {
              const characteristics = await svc.getCharacteristics();
              if (characteristics.length > 0) {
                service = svc;
                // Find writable characteristic
                for (const char of characteristics) {
                  console.log('Characteristic properties:', char.properties);
                  if (char.properties.write || char.properties.writeWithoutResponse) {
                    characteristic = char;
                    break;
                  }
                }
                if (!characteristic) {
                  characteristic = characteristics[0];
                }
                break;
              }
            } catch (charError) {
              console.error('Error getting characteristics:', charError);
            }
          }
        }
      } catch (e) {
        console.error('Could not retrieve services:', e);
        throw new Error('GATT Server disconnected while retrieving services. Please unpair the printer from Windows first, then try again.');
      }
    }

    if (!service || !characteristic) {
      throw new Error('Could not find print service or writable characteristic. Make sure your printer supports Web Bluetooth (BLE) printing, not classic Bluetooth.');
    }

    connectedDevice = { device, server, service, characteristic };

    device.addEventListener('gattserverdisconnected', () => {
      console.log('Printer disconnected');
      connectedDevice = null;
    });

    return connectedDevice;
  } catch (error) {
    console.error('Bluetooth printer connection error:', error);
    return null;
  }
};

const ESC = '\x1B';
const GS = '\x1D';

export const ReceiptCommands = {
  init: ESC + '@',
  bold: (on: boolean) => ESC + (on ? 'E\x01' : 'E\x00'),
  doubleHeight: () => ESC + '!\x10',
  normalSize: () => ESC + '!\x00',
  alignLeft: () => ESC + 'a\x00',
  alignCenter: () => ESC + 'a\x01',
  alignRight: () => ESC + 'a\x02',
  feed: (n: number = 1) => ESC + 'd' + String.fromCharCode(n),
  cut: () => GS + 'V\x00',
  beep: () => ESC + 'B\x09\x02',
};

export const printReceipt = async (receipt: {
  storeName: string;
  address?: string;
  phone?: string;
  transactionNumber: string;
  cashier: string;
  date: string;
  items: Array<{ name: string; qty: number; price: number; total: number }>;
  subtotal: number;
  discount?: number;
  tax?: number;
  total: number;
  payment: number;
  change: number;
}) => {
  // Helper function to ensure connection
  const ensureConnected = async (): Promise<boolean> => {
    // Check if already connected
    if (connectedDevice?.device?.gatt?.connected) {
      return true;
    }
    
    // If we have a device but disconnected, try to reconnect
    if (connectedDevice?.device) {
      try {
        console.log('Reconnecting to Bluetooth device...');
        
        // Disconnect first if there's a stale connection
        if (connectedDevice.device.gatt?.connected) {
          connectedDevice.device.gatt.disconnect();
          await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        const server = await connectedDevice.device.gatt!.connect();
        connectedDevice.server = server;
        
        // Verify connection
        if (!server.connected) {
          throw new Error('GATT server connection failed');
        }
        
        // Try multiple service UUIDs for reconnection
        const serviceUUIDs = [
          '000018f0-0000-1000-8000-00805f9b34fb',
          '0000ff00-0000-1000-8000-00805f9b34fb',
          'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
          'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
          '00001101-0000-1000-8000-00805f9b34fb',
        ];

        let found = false;
        for (const serviceUUID of serviceUUIDs) {
          try {
            const service = await server.getPrimaryService(serviceUUID);
            const characteristics = await service.getCharacteristics();
            if (characteristics.length > 0) {
              connectedDevice.service = service;
              // Find writable characteristic
              for (const char of characteristics) {
                if (char.properties.write || char.properties.writeWithoutResponse) {
                  connectedDevice.characteristic = char;
                  found = true;
                  break;
                }
              }
              if (!found) {
                connectedDevice.characteristic = characteristics[0];
              }
              found = true;
              break;
            }
          } catch (e) {
            // Try next service UUID
          }
        }

        // If no known service found, try any available
        if (!found) {
          const services = await server.getPrimaryServices();
          if (services.length > 0) {
            connectedDevice.service = services[0];
            const characteristics = await services[0].getCharacteristics();
            if (characteristics.length > 0) {
              connectedDevice.characteristic = characteristics[0];
              found = true;
            }
          }
        }
        
        if (!found) {
          throw new Error('Could not find service or characteristic');
        }
        
        return true;
      } catch (error) {
        console.error('Reconnection failed:', error);
        connectedDevice = null;
      }
    }
    
    // Full new connection
    console.log('Connecting to Bluetooth printer...');
    const connected = await connectPrinter();
    return connected !== null;
  };

  // Ensure we're connected
  const isConnected = await ensureConnected();
  if (!isConnected) return false;

  try {
    let text = '';

    text += ReceiptCommands.init;
    text += ReceiptCommands.bold(true);
    text += ReceiptCommands.alignCenter();
    text += receipt.storeName + '\n';
    text += ReceiptCommands.bold(false);
    text += (receipt.address || '') + '\n';
    text += (receipt.phone || '') + '\n\n';

    text += ReceiptCommands.alignLeft();
    text += `No: ${receipt.transactionNumber}\n`;
    text += `Kasir: ${receipt.cashier}\n`;
    text += `Tanggal: ${receipt.date}\n`;
    text += '─'.repeat(32) + '\n';

    for (const item of receipt.items) {
      text += `${item.name}\n`;
      text += `  ${item.qty} x ${formatPrice(item.price)}  ${formatPrice(item.total)}\n`;
    }

    text += '─'.repeat(32) + '\n';

    text += ReceiptCommands.alignRight();
    text += `Subtotal: ${formatPrice(receipt.subtotal)}\n`;
    if (receipt.discount && receipt.discount > 0) {
      text += `Diskon: -${formatPrice(receipt.discount)}\n`;
    }
    if (receipt.tax && receipt.tax > 0) {
      text += `Pajak: ${formatPrice(receipt.tax)}\n`;
    }
    text += ReceiptCommands.bold(true);
    text += `TOTAL: ${formatPrice(receipt.total)}\n`;
    text += `Bayar: ${formatPrice(receipt.payment)}\n`;
    text += `Kembali: ${formatPrice(receipt.change)}\n`;
    text += ReceiptCommands.bold(false);

    text += '\n';
    text += ReceiptCommands.alignCenter();
    text += ReceiptCommands.doubleHeight();
    text += 'Terima Kasih!\n';
    text += ReceiptCommands.normalSize();
    text += '\n';
    text += '─'.repeat(32) + '\n';
    text += ReceiptCommands.feed(3);
    text += ReceiptCommands.cut();

    const encoder = new TextEncoder();
    await connectedDevice!.characteristic.writeValue(encoder.encode(text));
    return true;
  } catch (error) {
    console.error('Print error:', error);
    return false;
  }
};

const formatPrice = (price: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(price);
};

export const disconnectPrinter = async () => {
  if (connectedDevice) {
    try {
      // Remove event listener to prevent memory leaks
      if (connectedDevice.device) {
        connectedDevice.device.removeEventListener?.('gattserverdisconnected', () => {});
      }
    } catch (e) {
      // Ignore errors when removing event listener
    }
    
    if (connectedDevice.device?.gatt?.connected) {
      connectedDevice.device.gatt.disconnect();
    }
    
    // Clear the reference regardless of disconnect success
    connectedDevice = null;
  }
};

export const isPrinterConnected = () => {
  try {
    return connectedDevice?.device?.gatt?.connected || false;
  } catch {
    return false;
  }
};

export default {
  connectPrinter,
  printReceipt,
  disconnectPrinter,
  isPrinterConnected,
};