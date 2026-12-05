#include <stddef.h>
#include <stdio.h>
#include <string.h>

typedef int CUdevice;
typedef int CUresult;
typedef struct {
  char bytes[16];
} CUuuid;

static const char *device_names[] = {
    "NVIDIA GeForce GTX 1650",
    "NVIDIA GeForce RTX 3070",
};

CUresult cuDriverGetVersion(int *version) {
  *version = 13020;
  return 0;
}

CUresult cuInit(unsigned int flags) { return flags == 0 ? 0 : 1; }

CUresult cuDeviceGetCount(int *count) {
  *count = 2;
  return 0;
}

CUresult cuDeviceGet(CUdevice *device, int ordinal) {
  if (ordinal < 0 || ordinal >= 2) {
    return 101;
  }
  *device = ordinal;
  return 0;
}

CUresult cuDeviceGetName(char *name, int length, CUdevice device) {
  if (device < 0 || device >= 2 || length < 1) {
    return 1;
  }
  snprintf(name, (size_t)length, "%s", device_names[device]);
  return 0;
}

CUresult cuDeviceGetAttribute(int *value, int attribute, CUdevice device) {
  if (device < 0 || device >= 2) {
    return 101;
  }
  switch (attribute) {
  case 33:
    *value = device == 0 ? 6 : 8;
    break;
  case 34:
    *value = 0;
    break;
  case 50:
    *value = 0;
    break;
  case 75:
    *value = device == 0 ? 7 : 8;
    break;
  case 76:
    *value = device == 0 ? 5 : 6;
    break;
  default:
    *value = 1;
    break;
  }
  return 0;
}

CUresult cuDeviceComputeCapability(int *major, int *minor, CUdevice device) {
  if (device < 0 || device >= 2) {
    return 101;
  }
  *major = device == 0 ? 7 : 8;
  *minor = device == 0 ? 5 : 6;
  return 0;
}

CUresult cuDeviceCanAccessPeer(int *can_access, CUdevice device,
                               CUdevice peer) {
  if (device < 0 || device >= 2 || peer < 0 || peer >= 2) {
    return 101;
  }
  *can_access = 0;
  return 0;
}

CUresult cuDeviceTotalMem_v2(size_t *bytes, CUdevice device) {
  if (device < 0 || device >= 2) {
    return 101;
  }
  *bytes = device == 0 ? 4ULL * 1024 * 1024 * 1024 : 8ULL * 1024 * 1024 * 1024;
  return 0;
}

CUresult cuDeviceGetUuid(CUuuid *uuid, CUdevice device) {
  if (device < 0 || device >= 2) {
    return 101;
  }
  memset(uuid, 0, sizeof(*uuid));
  uuid->bytes[0] = (char)(device + 1);
  return 0;
}
