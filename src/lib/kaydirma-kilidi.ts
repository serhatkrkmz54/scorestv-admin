/**
 * Modal açıkken arka planın kaydırılmasını kapatır; dönen fonksiyon önceki
 * değeri geri koyar (efektin temizliğinde çağrılır).
 *
 * Bileşenin içinde `document.body.style.overflow = …` yazmak React'in
 * derleyici kurallarına göre "bileşen dışındaki değeri değiştirmek"
 * (react-hooks/immutability); DOM işi burada, efekt yalnız çağırıyor.
 */
export function govdeKaydirmasiniKilitle(): () => void {
  const stil = document.body.style;
  const onceki = stil.getPropertyValue("overflow");
  stil.setProperty("overflow", "hidden");
  return () => {
    if (onceki) stil.setProperty("overflow", onceki);
    else stil.removeProperty("overflow");
  };
}
