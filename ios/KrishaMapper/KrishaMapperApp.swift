import SwiftUI

@main
struct KrishaMapperApp: App {
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .background(Color(red: 5 / 255, green: 10 / 255, blue: 20 / 255))
                .preferredColorScheme(.dark)
        }
    }
}
