import CryptoKit
import Foundation
import LocalAuthentication
import Security

@objc(RunelayEnclave)
final class Enclave: NSObject {
  typealias SigningKey = SecureEnclave.P256.Signing.PrivateKey

  @objc static var available: Bool { SecureEnclave.isAvailable }

  @objc static func accessControl() -> SecAccessControl? {
    SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, [.privateKeyUsage, .biometryCurrentSet], nil)
  }

  @objc static func createKey() -> [Data]? {
    guard let access = accessControl(), let key = try? SigningKey(accessControl: access) else { return nil }
    return [key.dataRepresentation, key.publicKey.x963Representation]
  }

  @objc static func opens(_ blob: Data) -> Bool {
    (try? SigningKey(dataRepresentation: blob)) != nil
  }

  @objc static func sign(_ message: Data, blob: Data, context: LAContext) -> Data? {
    context.interactionNotAllowed = true
    guard let key = try? SigningKey(dataRepresentation: blob, authenticationContext: context) else { return nil }
    return try? key.signature(for: message).derRepresentation
  }
}
