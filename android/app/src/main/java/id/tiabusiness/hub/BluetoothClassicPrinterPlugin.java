package id.tiabusiness.hub;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.IOException;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "BluetoothClassicPrinter",
    permissions = {
        @Permission(
            alias = "bluetooth",
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            }
        )
    }
)
public class BluetoothClassicPrinterPlugin extends Plugin {

    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private BluetoothSocket activeSocket = null;
    private OutputStream activeOutput = null;
    private String connectedAddress = null;
    private String connectedName = null;

    private BluetoothAdapter getAdapter() {
        Context ctx = getContext();
        if (ctx != null) {
            BluetoothManager mgr = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
            if (mgr != null && mgr.getAdapter() != null) {
                return mgr.getAdapter();
            }
        }
        return BluetoothAdapter.getDefaultAdapter();
    }

    private boolean hasBluetoothPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return getPermissionState("bluetooth") == PermissionState.GRANTED;
    }

    @PluginMethod
    public void listPairedDevices(PluginCall call) {
        if (!hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "onListPermissionResult");
            return;
        }
        doListPairedDevices(call);
    }

    @PermissionCallback
    private void onListPermissionResult(PluginCall call) {
        if (!hasBluetoothPermission()) {
            call.reject("Izin Perangkat Terdekat (Bluetooth) ditolak. Aktifkan di Pengaturan HP Anda.");
            return;
        }
        doListPairedDevices(call);
    }

    @SuppressLint("MissingPermission")
    private void doListPairedDevices(PluginCall call) {
        BluetoothAdapter adapter = getAdapter();
        if (adapter == null) {
            call.reject("Perangkat ini tidak memiliki modul Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("Bluetooth HP belum menyala. Aktifkan Bluetooth terlebih dahulu.");
            return;
        }

        JSArray devices = new JSArray();
        Set<BluetoothDevice> bonded = adapter.getBondedDevices();
        if (bonded != null) {
            for (BluetoothDevice d : bonded) {
                JSObject item = new JSObject();
                item.put("name", d.getName() != null ? d.getName() : "Perangkat Bluetooth");
                item.put("address", d.getAddress());
                devices.put(item);
            }
        }

        JSObject ret = new JSObject();
        ret.put("devices", devices);
        call.resolve(ret);
    }

    @PluginMethod
    public void connect(PluginCall call) {
        String address = call.getString("address");
        if (address == null || address.trim().isEmpty()) {
            call.reject("Alamat MAC printer Bluetooth wajib diisi.");
            return;
        }
        if (!hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "onConnectPermissionResult");
            return;
        }
        doConnect(call, address.trim());
    }

    @PermissionCallback
    private void onConnectPermissionResult(PluginCall call) {
        if (!hasBluetoothPermission()) {
            call.reject("Izin Bluetooth ditolak. Aktifkan izin Perangkat Terdekat di Pengaturan HP.");
            return;
        }
        String address = call.getString("address");
        if (address == null || address.trim().isEmpty()) {
            call.reject("Alamat MAC printer tidak valid.");
            return;
        }
        doConnect(call, address.trim());
    }

    @SuppressLint("MissingPermission")
    private void openSocketSync(String address) throws IOException {
        BluetoothAdapter adapter = getAdapter();
        if (adapter == null) throw new IOException("Bluetooth tidak tersedia di perangkat ini.");
        if (!adapter.isEnabled()) throw new IOException("Bluetooth HP belum menyala.");

        if (activeSocket != null && activeSocket.isConnected() && address.equalsIgnoreCase(connectedAddress)) {
            return;
        }

        closeSocketSync();
        try {
            adapter.cancelDiscovery();
        } catch (Exception ignored) {
        }

        BluetoothDevice device = adapter.getRemoteDevice(address);
        BluetoothSocket socket = null;
        try {
            socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
            socket.connect();
        } catch (IOException primaryErr) {
            try {
                if (socket != null) socket.close();
            } catch (Exception ignored) {
            }
            // Fallback RFCOMM channel 1 untuk printer thermal Classic (WOYA, RPP02N, Eppos, Xprinter)
            try {
                Method m = device.getClass().getMethod("createRfcommSocket", int.class);
                socket = (BluetoothSocket) m.invoke(device, 1);
                socket.connect();
            } catch (Exception fallbackErr) {
                try {
                    if (socket != null) socket.close();
                } catch (Exception ignored) {
                }
                throw new IOException(
                    "Gagal terhubung ke printer (" + (device.getName() != null ? device.getName() : address) +
                    "). Pastikan printer menyala dan tidak terhubung ke HP lain."
                );
            }
        }

        activeSocket = socket;
        activeOutput = socket.getOutputStream();
        connectedAddress = address;
        connectedName = device.getName() != null ? device.getName() : "Printer Thermal";
    }

    private void closeSocketSync() {
        try {
            if (activeOutput != null) activeOutput.close();
        } catch (Exception ignored) {
        }
        try {
            if (activeSocket != null) activeSocket.close();
        } catch (Exception ignored) {
        }
        activeOutput = null;
        activeSocket = null;
        connectedAddress = null;
        connectedName = null;
    }

    private void doConnect(PluginCall call, String address) {
        executor.execute(() -> {
            try {
                openSocketSync(address);
                JSObject ret = new JSObject();
                ret.put("connected", true);
                ret.put("name", connectedName);
                ret.put("address", connectedAddress);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Gagal terhubung ke printer Bluetooth.");
            }
        });
    }

    @PluginMethod
    public void printBase64(PluginCall call) {
        String base64Data = call.getString("data");
        String address = call.getString("address");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Data cetak kosong.");
            return;
        }
        if (!hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "onPrintPermissionResult");
            return;
        }
        doPrint(call, base64Data, address);
    }

    @PermissionCallback
    private void onPrintPermissionResult(PluginCall call) {
        if (!hasBluetoothPermission()) {
            call.reject("Izin Bluetooth diperlukan untuk mencetak struk.");
            return;
        }
        doPrint(call, call.getString("data"), call.getString("address"));
    }

    private void doPrint(PluginCall call, String base64Data, String address) {
        executor.execute(() -> {
            try {
                String targetAddress = (address != null && !address.trim().isEmpty())
                    ? address.trim()
                    : connectedAddress;

                boolean needReconnect = activeSocket == null
                    || !activeSocket.isConnected()
                    || activeOutput == null
                    || (targetAddress != null && !targetAddress.equalsIgnoreCase(connectedAddress));

                if (needReconnect) {
                    if (targetAddress == null || targetAddress.isEmpty()) {
                        call.reject("Printer Bluetooth belum dipilih. Pilih printer di Pengaturan -> Printer.");
                        return;
                    }
                    openSocketSync(targetAddress);
                }

                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                int chunkSize = 256;
                for (int i = 0; i < bytes.length; i += chunkSize) {
                    int len = Math.min(chunkSize, bytes.length - i);
                    activeOutput.write(bytes, i, len);
                    activeOutput.flush();
                    try {
                        Thread.sleep(15);
                    } catch (InterruptedException ignored) {
                    }
                }

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("name", connectedName != null ? connectedName : "Printer Thermal");
                call.resolve(ret);
            } catch (Exception e) {
                closeSocketSync();
                call.reject(e.getMessage() != null ? e.getMessage() : "Gagal mengirim data ke printer Bluetooth.");
            }
        });
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        boolean isConn = activeSocket != null && activeSocket.isConnected();
        ret.put("connected", isConn);
        ret.put("name", isConn ? connectedName : null);
        ret.put("address", isConn ? connectedAddress : null);
        call.resolve(ret);
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        executor.execute(() -> {
            closeSocketSync();
            JSObject ret = new JSObject();
            ret.put("disconnected", true);
            call.resolve(ret);
        });
    }
}
