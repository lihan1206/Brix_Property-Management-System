#include "models.h"
#include <cjson/cJSON.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// External references
extern Resident *g_residents;
extern int g_resident_count;
extern RepairRequest *g_repairs;
extern int g_repair_count;

// Forward declaration
uint32_t calculate_crc32(const unsigned char *s, size_t n);

// =========================================================
// Binary I/O (Residents)
// =========================================================

int save_residents(Resident *list, int count, const char *filename) {
  FILE *fp = fopen(filename, "wb");
  if (!fp)
    return 0;

  for (int i = 0; i < count; i++) {
    size_t data_size = sizeof(Resident) - sizeof(uint32_t);
    list[i].crc32 = calculate_crc32((unsigned char *)&list[i], data_size);
  }

  size_t written = fwrite(list, sizeof(Resident), count, fp);
  fclose(fp);
  return written == (size_t)count;
}

int load_residents(Resident **list, int *count, const char *filename) {
  FILE *fp = fopen(filename, "rb");
  if (!fp) {
    *count = 0;
    return 0;
  }

  fseek(fp, 0, SEEK_END);
  long filesize = ftell(fp);
  rewind(fp);

  int num_records = filesize / sizeof(Resident);
  if (num_records <= 0) {
    *count = 0;
    fclose(fp);
    return 0;
  }

  *list = malloc(sizeof(Resident) * num_records);
  if (!*list) {
    *count = 0;
    fclose(fp);
    return 0;
  }

  size_t read_count = fread(*list, sizeof(Resident), num_records, fp);
  fclose(fp);

  if (read_count != (size_t)num_records) {
    free(*list);
    *count = 0;
    return 0;
  }

  // CRC validation
  for (int i = 0; i < num_records; i++) {
    uint32_t stored = (*list)[i].crc32;
    size_t data_size = sizeof(Resident) - sizeof(uint32_t);
    uint32_t computed =
        calculate_crc32((unsigned char *)&(*list)[i], data_size);

    if (stored != computed) {
      free(*list);
      *count = 0;
      return 0;
    }
  }

  *count = num_records;
  return 1;
}

// =========================================================
// Parking I/O
// =========================================================

int save_parking(ParkingSpot *list, int count, const char *filename) {
  FILE *fp = fopen(filename, "wb");
  if (!fp)
    return 0;

  for (int i = 0; i < count; i++) {
    list[i].crc32 =
        calculate_crc32((unsigned char *)&list[i], sizeof(ParkingSpot) - 4);
  }

  fwrite(list, sizeof(ParkingSpot), count, fp);
  fclose(fp);
  return 1;
}

int load_parking(ParkingSpot **list, int *count, const char *filename) {
  FILE *fp = fopen(filename, "rb");
  if (!fp) {
    *count = 0;
    return 0;
  }

  fseek(fp, 0, SEEK_END);
  long size = ftell(fp);
  rewind(fp);

  *count = size / sizeof(ParkingSpot);
  *list = malloc(sizeof(ParkingSpot) * (*count));
  fread(*list, sizeof(ParkingSpot), *count, fp);
  fclose(fp);
  return 1;
}

// ============================================================================
// Community Management
// ============================================================================

int save_community(const char *filename, const Community *community) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  Community temp = *community;
  temp.crc32 = calculate_crc32((unsigned char *)&temp,
                               sizeof(Community) - sizeof(uint32_t));

  fwrite(&temp, sizeof(Community), 1, file);
  fclose(file);
  return 1;
}

int load_community(const char *filename, Community *community) {
  FILE *file = fopen(filename, "rb");
  if (!file)
    return 0;

  fread(community, sizeof(Community), 1, file);
  fclose(file);

  uint32_t stored_crc = community->crc32;
  uint32_t computed_crc = calculate_crc32((unsigned char *)community,
                                          sizeof(Community) - sizeof(uint32_t));

  return (stored_crc == computed_crc);
}

// ============================================================================
// Housing Types Management
// ============================================================================

int save_housing_types(const char *filename, const HousingType *types,
                       int count) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  for (int i = 0; i < count; i++) {
    HousingType temp = types[i];
    temp.crc32 = calculate_crc32((unsigned char *)&temp,
                                 sizeof(HousingType) - sizeof(uint32_t));
    fwrite(&temp, sizeof(HousingType), 1, file);
  }

  fclose(file);
  return 1;
}

int load_housing_types(const char *filename, HousingType **types, int *count) {
  FILE *file = fopen(filename, "rb");
  if (!file)
    return 0;

  fseek(file, 0, SEEK_END);
  long file_size = ftell(file);
  fseek(file, 0, SEEK_SET);

  *count = file_size / sizeof(HousingType);
  *types = malloc(sizeof(HousingType) * (*count));

  for (int i = 0; i < *count; i++) {
    fread(&(*types)[i], sizeof(HousingType), 1, file);

    uint32_t stored_crc = (*types)[i].crc32;
    uint32_t computed_crc = calculate_crc32(
        (unsigned char *)&(*types)[i], sizeof(HousingType) - sizeof(uint32_t));

    if (stored_crc != computed_crc) {
      free(*types);
      fclose(file);
      return 0;
    }
  }

  fclose(file);
  return 1;
}

// ============================================================================
// Vehicle Management
// ============================================================================

int save_vehicles(const char *filename, const Vehicle *vehicles, int count) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  for (int i = 0; i < count; i++) {
    Vehicle temp = vehicles[i];
    temp.crc32 = calculate_crc32((unsigned char *)&temp,
                                 sizeof(Vehicle) - sizeof(uint32_t));
    fwrite(&temp, sizeof(Vehicle), 1, file);
  }

  fclose(file);
  return 1;
}

int load_vehicles(const char *filename, Vehicle **vehicles, int *count) {
  FILE *file = fopen(filename, "rb");
  if (!file) {
    *count = 0;
    return 0;
  }

  fseek(file, 0, SEEK_END);
  long file_size = ftell(file);
  fseek(file, 0, SEEK_SET);

  *count = file_size / sizeof(Vehicle);
  if (*count == 0) {
    fclose(file);
    return 0;
  }

  *vehicles = malloc(sizeof(Vehicle) * (*count));
  if (!*vehicles) {
    fclose(file);
    return 0;
  }

  for (int i = 0; i < *count; i++) {
    fread(&(*vehicles)[i], sizeof(Vehicle), 1, file);

    uint32_t stored_crc = (*vehicles)[i].crc32;
    uint32_t computed_crc = calculate_crc32((unsigned char *)&(*vehicles)[i],
                                            sizeof(Vehicle) - sizeof(uint32_t));

    if (stored_crc != computed_crc) {
      free(*vehicles);
      fclose(file);
      *count = 0;
      return 0;
    }
  }

  fclose(file);
  return 1;
}

// ============================================================================
// Property Fee Rule Management
// ============================================================================

int save_fee_rule(const char *filename, const PropertyFeeRule *rule) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  PropertyFeeRule temp = *rule;
  temp.crc32 = calculate_crc32((unsigned char *)&temp,
                               sizeof(PropertyFeeRule) - sizeof(uint32_t));

  fwrite(&temp, sizeof(PropertyFeeRule), 1, file);
  fclose(file);
  return 1;
}

int load_fee_rule(const char *filename, PropertyFeeRule *rule) {
  FILE *file = fopen(filename, "rb");
  if (!file)
    return 0;

  fread(rule, sizeof(PropertyFeeRule), 1, file);
  fclose(file);

  uint32_t stored_crc = rule->crc32;
  uint32_t computed_crc = calculate_crc32(
      (unsigned char *)rule, sizeof(PropertyFeeRule) - sizeof(uint32_t));

  return (stored_crc == computed_crc);
}

// ============================================================================
// Fee Payment Records Management
// ============================================================================

int save_fee_payments(const char *filename, const FeePayment *payments,
                      int count) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  for (int i = 0; i < count; i++) {
    FeePayment temp = payments[i];
    temp.crc32 = calculate_crc32((unsigned char *)&temp,
                                 sizeof(FeePayment) - sizeof(uint32_t));
    fwrite(&temp, sizeof(FeePayment), 1, file);
  }

  fclose(file);
  return 1;
}

int load_fee_payments(const char *filename, FeePayment **payments, int *count) {
  FILE *file = fopen(filename, "rb");
  if (!file) {
    *count = 0;
    return 0;
  }

  fseek(file, 0, SEEK_END);
  long file_size = ftell(file);
  fseek(file, 0, SEEK_SET);

  *count = file_size / sizeof(FeePayment);
  if (*count == 0) {
    fclose(file);
    return 0;
  }

  *payments = malloc(sizeof(FeePayment) * (*count));
  if (!*payments) {
    fclose(file);
    return 0;
  }

  for (int i = 0; i < *count; i++) {
    fread(&(*payments)[i], sizeof(FeePayment), 1, file);

    uint32_t stored_crc = (*payments)[i].crc32;
    uint32_t computed_crc =
        calculate_crc32((unsigned char *)&(*payments)[i],
                        sizeof(FeePayment) - sizeof(uint32_t));

    if (stored_crc != computed_crc) {
      free(*payments);
      fclose(file);
      *count = 0;
      return 0;
    }
  }

  fclose(file);
  return 1;
}

//=============================================================================
// Repair Requests (Binary with CRC32)
//=============================================================================

int save_repairs(const char *filename, RepairRequest *list, int count) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  fwrite(&count, sizeof(int), 1, file);

  for (int i = 0; i < count; i++) {
    RepairRequest temp = list[i];
    temp.crc32 = calculate_crc32((unsigned char *)&temp,
                                 sizeof(RepairRequest) - sizeof(uint32_t));
    fwrite(&temp, sizeof(RepairRequest), 1, file);
  }

  fclose(file);
  return 1;
}

int load_repairs(const char *filename, RepairRequest **list, int *count) {
  FILE *file = fopen(filename, "rb");
  if (!file) {
    *list = NULL;
    *count = 0;
    return 1; // Not an error, file may not exist yet
  }

  fread(count, sizeof(int), 1, file);
  if (*count <= 0 || *count > 10000) {
    *count = 0;
    fclose(file);
    return 0;
  }

  *list = malloc(sizeof(RepairRequest) * (*count));
  for (int i = 0; i < *count; i++) {
    fread(&(*list)[i], sizeof(RepairRequest), 1, file);

    uint32_t stored_crc = (*list)[i].crc32;
    uint32_t computed_crc = calculate_crc32(
        (unsigned char *)&(*list)[i], sizeof(RepairRequest) - sizeof(uint32_t));

    if (stored_crc != computed_crc) {
      fprintf(stderr, "CRC mismatch for repair %d\n", i);
      free(*list);
      *list = NULL;
      *count = 0;
      fclose(file);
      return 0;
    }
  }

  fclose(file);
  return 1;
}

//=============================================================================
// Complaints (Binary with CRC32)
//=============================================================================

int save_complaints(const char *filename, Complaint *list, int count) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  fwrite(&count, sizeof(int), 1, file);

  for (int i = 0; i < count; i++) {
    Complaint temp = list[i];
    temp.crc32 = calculate_crc32((unsigned char *)&temp,
                                 sizeof(Complaint) - sizeof(uint32_t));
    fwrite(&temp, sizeof(Complaint), 1, file);
  }

  fclose(file);
  return 1;
}

int load_complaints(const char *filename, Complaint **list, int *count) {
  FILE *file = fopen(filename, "rb");
  if (!file) {
    *list = NULL;
    *count = 0;
    return 1;
  }

  fread(count, sizeof(int), 1, file);
  if (*count <= 0 || *count > 10000) {
    *count = 0;
    fclose(file);
    return 0;
  }

  *list = malloc(sizeof(Complaint) * (*count));
  for (int i = 0; i < *count; i++) {
    fread(&(*list)[i], sizeof(Complaint), 1, file);

    uint32_t stored_crc = (*list)[i].crc32;
    uint32_t computed_crc = calculate_crc32(
        (unsigned char *)&(*list)[i], sizeof(Complaint) - sizeof(uint32_t));

    if (stored_crc != computed_crc) {
      fprintf(stderr, "CRC mismatch for complaint %d\n", i);
      free(*list);
      *list = NULL;
      *count = 0;
      fclose(file);
      return 0;
    }
  }

  fclose(file);
  return 1;
}

//=============================================================================
// User Accounts (Binary with CRC32)
//=============================================================================

int save_users(const char *filename, const UserAccount *users, int count) {
  FILE *file = fopen(filename, "wb");
  if (!file)
    return 0;

  fwrite(&count, sizeof(int), 1, file);

  for (int i = 0; i < count; i++) {
    UserAccount temp = users[i];
    temp.crc32 = calculate_crc32((unsigned char *)&temp,
                                 sizeof(UserAccount) - sizeof(uint32_t));
    fwrite(&temp, sizeof(UserAccount), 1, file);
  }

  fclose(file);
  return 1;
}

int load_users(const char *filename, UserAccount **users, int *count) {
  FILE *file = fopen(filename, "rb");
  if (!file) {
    *users = NULL;
    *count = 0;
    return 1; // Not an error, file may not exist yet
  }

  fread(count, sizeof(int), 1, file);
  if (*count <= 0 || *count > 10000) {
    *count = 0;
    fclose(file);
    return 0;
  }

  *users = malloc(sizeof(UserAccount) * (*count));
  for (int i = 0; i < *count; i++) {
    fread(&(*users)[i], sizeof(UserAccount), 1, file);

    uint32_t stored_crc = (*users)[i].crc32;
    uint32_t computed_crc = calculate_crc32(
        (unsigned char *)&(*users)[i], sizeof(UserAccount) - sizeof(uint32_t));

    if (stored_crc != computed_crc) {
      fprintf(stderr, "CRC mismatch for user %d\n", i);
      free(*users);
      *users = NULL;
      *count = 0;
      fclose(file);
      return 0;
    }
  }

  fclose(file);
  return 1;
}

int save_notifications(const char *filename, Notification *list, int count) {
  FILE *file = fopen(filename, "wb");
  if (!file) {
    perror("Failed to open notifications file for writing");
    return 0;
  }

  fwrite(&count, sizeof(int), 1, file);
  for (int i = 0; i < count; i++) {
    fwrite(&list[i], sizeof(Notification), 1, file);
  }

  fclose(file);
  return 1;
}

int load_notifications(const char *filename, Notification **list, int *count) {
  FILE *file = fopen(filename, "rb");
  if (!file) {
    *list = NULL;
    *count = 0;
    return 1; // Not an error
  }

  fread(count, sizeof(int), 1, file);
  if (*count <= 0 || *count > 10000) {
    *list = NULL;
    *count = 0;
    fclose(file);
    return 1;
  }

  *list = malloc(sizeof(Notification) * (*count));
  if (!*list) {
    perror("Failed to allocate memory for notifications");
    *count = 0;
    fclose(file);
    return 0;
  }

  for (int i = 0; i < *count; i++) {
    fread(&(*list)[i], sizeof(Notification), 1, file);
  }

  fclose(file);
  return 1;
}
