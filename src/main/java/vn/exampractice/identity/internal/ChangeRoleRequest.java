package vn.exampractice.identity.internal;

import jakarta.validation.constraints.NotNull;

/** Body của {@code PUT /api/admin/users/{id}/role}. */
record ChangeRoleRequest(@NotNull(message = "Không được để trống") Role role) {
}
