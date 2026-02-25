#include <stdio.h>

// Function Prototype
void start_http_server();

int main() {
  printf("Smart Commune Backend Starting...\n");

  // Start Server (Blocking)
  // Initialization of data is now handled inside start_http_server()
  start_http_server();

  return 0;
}
