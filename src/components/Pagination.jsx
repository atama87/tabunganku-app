import React from "react";

const Pagination = ({ itemsPerPage, totalItems, paginate, currentPage }) => {
  const pageNumbers = [];

  for (let i = 1; i <= Math.ceil(totalItems / itemsPerPage); i++) {
    pageNumbers.push(i);
  }

  // Jika halaman cuma 1, tidak usah tampilkan navigasi
  if (pageNumbers.length <= 1) return null;

  return (
    <div className="flex justify-center mt-6 space-x-1">
      {/* Tombol Prev */}
      <button
        onClick={() => paginate(currentPage - 1)}
        disabled={currentPage === 1}
        className="px-3 py-1 rounded border bg-white disabled:opacity-50"
      >
        &lt;
      </button>

      {/* Angka Halaman */}
      {pageNumbers.map((number) => (
        <button
          key={number}
          onClick={() => paginate(number)}
          className={`px-3 py-1 rounded border font-bold ${
            currentPage === number
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          {number}
        </button>
      ))}

      {/* Tombol Next */}
      <button
        onClick={() => paginate(currentPage + 1)}
        disabled={currentPage === pageNumbers.length}
        className="px-3 py-1 rounded border bg-white disabled:opacity-50"
      >
        &gt;
      </button>
    </div>
  );
};

export default Pagination;