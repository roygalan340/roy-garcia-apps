package com.billarcontrol.app;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.cert.Certificate;
import java.security.spec.ECGenParameterSpec;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "LicenseDevice")
public class LicenseDevicePlugin extends Plugin {
    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String DEVICE_KEY_ALIAS = "billar_control_device_key_v1";
    private static final String STORAGE_KEY_ALIAS = "billar_control_license_storage_v1";
    private static final String PREFERENCES_NAME = "license_secure";
    private static final Set<String> ALLOWED_STORAGE_KEYS = new HashSet<>(Arrays.asList(
        "license-token",
        "trial-start-ms",
        "last-seen-ms",
        "remote-check-ms"
    ));

    @PluginMethod
    public void getDeviceIdentity(PluginCall call) {
        try {
            KeyPair pair = getOrCreateDeviceKeyPair();
            byte[] publicKeyDer = pair.getPublic().getEncoded();
            byte[] thumbprint = MessageDigest.getInstance("SHA-256").digest(publicKeyDer);
            JSObject result = new JSObject();
            result.put("publicKey", Base64.encodeToString(
                publicKeyDer,
                Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP
            ));
            result.put("thumbprint", Base64.encodeToString(
                thumbprint,
                Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP
            ));
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not access the Android Keystore device identity", exception);
        }
    }

    @PluginMethod
    public void signActivationProof(PluginCall call) {
        String message = call.getString("message");
        if (message == null || message.isEmpty() || message.length() > 2048) {
            call.reject("Activation proof message is invalid");
            return;
        }
        try {
            KeyPair pair = getOrCreateDeviceKeyPair();
            Signature signer = Signature.getInstance("SHA256withECDSA");
            signer.initSign(pair.getPrivate());
            signer.update(message.getBytes(StandardCharsets.UTF_8));
            JSObject result = new JSObject();
            result.put("signature", Base64.encodeToString(
                signer.sign(),
                Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP
            ));
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not sign the activation proof with Android Keystore", exception);
        }
    }

    @PluginMethod
    public void getSecureValue(PluginCall call) {
        String key = call.getString("key");
        if (!isAllowedStorageKey(key)) {
            call.reject("Secure storage key is not allowed");
            return;
        }
        try {
            SharedPreferences preferences = getContext().getSharedPreferences(
                PREFERENCES_NAME,
                android.content.Context.MODE_PRIVATE
            );
            String encodedValue = preferences.getString(key, null);
            JSObject result = new JSObject();
            result.put("value", encodedValue == null ? null : decryptValue(key, encodedValue));
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not read the encrypted licensing state", exception);
        }
    }

    @PluginMethod
    public void setSecureValue(PluginCall call) {
        String key = call.getString("key");
        String value = call.getString("value");
        if (!isAllowedStorageKey(key) || value == null || value.length() > 10_000) {
            call.reject("Secure storage value is invalid");
            return;
        }
        try {
            String encrypted = encryptValue(key, value);
            SharedPreferences preferences = getContext().getSharedPreferences(
                PREFERENCES_NAME,
                android.content.Context.MODE_PRIVATE
            );
            if (!preferences.edit().putString(key, encrypted).commit()) {
                throw new IllegalStateException("Encrypted licensing state could not be persisted");
            }
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not persist the encrypted licensing state", exception);
        }
    }

    private boolean isAllowedStorageKey(String key) {
        return key != null && ALLOWED_STORAGE_KEYS.contains(key);
    }

    private KeyPair getOrCreateDeviceKeyPair() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER);
        keyStore.load(null);
        if (!keyStore.containsAlias(DEVICE_KEY_ALIAS)) {
            KeyPairGenerator generator = KeyPairGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_EC,
                KEYSTORE_PROVIDER
            );
            generator.initialize(new KeyGenParameterSpec.Builder(
                DEVICE_KEY_ALIAS,
                KeyProperties.PURPOSE_SIGN
            )
                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .setUserAuthenticationRequired(false)
                .build());
            generator.generateKeyPair();
            keyStore.load(null);
        }

        Certificate certificate = keyStore.getCertificate(DEVICE_KEY_ALIAS);
        PrivateKey privateKey = (PrivateKey) keyStore.getKey(DEVICE_KEY_ALIAS, null);
        if (certificate == null || privateKey == null) {
            throw new IllegalStateException("Android Keystore device identity is incomplete");
        }
        return new KeyPair(certificate.getPublicKey(), privateKey);
    }

    private SecretKey getStorageKey(boolean createIfMissing) throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER);
        keyStore.load(null);
        if (keyStore.containsAlias(STORAGE_KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(STORAGE_KEY_ALIAS, null);
        }
        if (!createIfMissing) {
            return null;
        }

        KeyGenerator generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            KEYSTORE_PROVIDER
        );
        generator.init(new KeyGenParameterSpec.Builder(
            STORAGE_KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build());
        return generator.generateKey();
    }

    private String encryptValue(String name, String value) throws Exception {
        SecretKey key = getStorageKey(true);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        byte[] ciphertext = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] iv = cipher.getIV();
        byte[] combined = new byte[iv.length + ciphertext.length];
        System.arraycopy(iv, 0, combined, 0, iv.length);
        System.arraycopy(ciphertext, 0, combined, iv.length, ciphertext.length);
        return Base64.encodeToString(combined, Base64.NO_WRAP);
    }

    private String decryptValue(String name, String encoded) throws Exception {
        byte[] combined = Base64.decode(encoded, Base64.NO_WRAP);
        if (combined.length < 28) {
            throw new IllegalStateException("Encrypted licensing state is truncated");
        }
        SecretKey key = getStorageKey(false);
        if (key == null) {
            throw new IllegalStateException("Android Keystore storage key is missing");
        }
        byte[] iv = Arrays.copyOfRange(combined, 0, 12);
        byte[] ciphertext = Arrays.copyOfRange(combined, 12, combined.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
    }
}
