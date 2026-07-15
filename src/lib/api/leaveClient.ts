export async function submitLeaveClient(
  formData: FormData,
  options?: { onProgress?: (percent: number) => void; signal?: AbortSignal; endpoint?: string }
) {
  const endpoint = options?.endpoint ?? "/api/leave/submit";

  // Detect any file attachment (multi or single) to decide whether to use XHR
  const multiFiles = formData.getAll("medicalDocuments[]") as File[];
  const singleFile = formData.get("medicalDocument") as File | null;
  const hasFile =
    (multiFiles.length > 0 && multiFiles[0] instanceof File && multiFiles[0].size > 0) ||
    (singleFile instanceof File && singleFile.size > 0);

  if (hasFile && options?.onProgress && typeof window !== "undefined") {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", endpoint, true);

      if (options?.signal) {
        options.signal.addEventListener("abort", () => {
          xhr.abort();
          reject(new Error("Upload aborted"));
        });
      }

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          options.onProgress?.(pct);
        }
      };

      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300) resolve(data);
          else reject(new Error(data?.error || data?.message || "Request failed"));
        } catch {
          reject(new Error("Invalid response"));
        }
      };

      xhr.onerror = () => reject(new Error("Network error"));
      xhr.send(formData);
    });
  }

  const res = await fetch(endpoint, {
    method: "POST",
    body: formData,
    signal: options?.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || data?.message || "Request failed");
  }
  return data;
}
