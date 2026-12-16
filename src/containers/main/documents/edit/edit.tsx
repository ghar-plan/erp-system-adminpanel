import { useParams } from "react-router-dom";
import DocumentCreate from "../create";

export default function DocumentEdit() {
  const { id } = useParams<{ id: string }>();
  return <DocumentCreate documentId={id} />;
}
